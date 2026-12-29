// The server side of the breeder's panel (src/pages/panel.astro): signing in with one password, reading and saving the list of kittens, taking in a
// photo. The key to Sanity stays here; the only thing this code can write is the list in the document "kittensPage".
//
// Set in Netlify (see docs/panel.md): PANEL_PASSWORD_HASH, SANITY_WRITE_TOKEN; SANITY_PROJECT_ID and SANITY_DATASET are those of the site.

import { createHmac, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const COOKIE = 'lr_panel';
const DAYS = 30; // how long a phone stays signed in
const MAX_KITTENS = 40;
const MAX_PHOTO = 4_000_000; // bytes (Netlify takes about 4.5 MB of a picture)
const LIMITS = { name: 60, line: 300, text: 5000, alt: 300 };
const ASSET = /^image-([a-zA-Z0-9]+-\d+x\d+)-([a-z]+)$/;

type Image = { _type?: 'image'; _key?: string; asset?: { _type?: 'reference'; _ref: string }; [more: string]: unknown };
type Row = { _key: string; _type?: string; name?: string; status?: string; line?: string; text?: string; alt?: string; photo?: Image; morePhotos?: Image[]; [more: string]: unknown };
export type Doc = { _id: string; _type: string; _rev: string; kittens?: Row[] };

/** What the panel needs of Sanity (netlify/functions/panel.mts makes it from the client; the tests from memory). */
export interface Store {
  read(): Promise<Doc | undefined>;
  /** Throws an error with `statusCode` 409 when the document is no longer at `rev`. */
  write(rev: string | null, kittens: Row[]): Promise<string>;
  upload(photo: Buffer): Promise<string>;
  /** The address of a photo on Sanity's own server. */
  base: string;
}

const json = (status: number, body: unknown, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...headers } });
const fail = (status: number, error: string) => json(status, { error });

// ---- the password and the session ----
const derive = promisify(scrypt) as (password: string, salt: Buffer, length: number) => Promise<Buffer>;

/** "salt:key", both in hex: what is kept in Netlify in place of the password. */
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  return `${salt.toString('hex')}:${(await derive(password, salt, 32)).toString('hex')}`;
}
async function passwordMatches(password: string, hash: string): Promise<boolean> {
  const [salt, key] = hash.split(':').map((part) => Buffer.from(part, 'hex'));
  if (!salt?.length || key?.length !== 32) return false;
  return timingSafeEqual(await derive(password, salt, 32), key);
}
// signed with the hash itself, so a new password signs every device out
const sign = (until: string, hash: string) => createHmac('sha256', `lr-panel-session:${hash}`).update(until).digest('hex');
const cookie = (value: string, seconds: number) => `${COOKIE}=${value}; Path=/api/; Max-Age=${seconds}; HttpOnly; Secure; SameSite=Strict`;

function signedIn(req: Request, hash: string): boolean {
  const value = (req.headers.get('cookie') ?? '').split(/;\s*/).find((c) => c.startsWith(`${COOKIE}=`))?.slice(COOKIE.length + 1) ?? '';
  const [until, signature = ''] = value.split('.');
  if (!/^\d+$/.test(until) || Number(until) < Date.now()) return false;
  const want = Buffer.from(sign(until, hash));
  const got = Buffer.from(signature);
  return got.length === want.length && timingSafeEqual(got, want);
}
// a change is taken only from the site's own pages
const sameSite = (req: Request) => {
  try {
    return new URL(req.headers.get('origin') ?? '').host === new URL(req.url).host;
  } catch {
    return false;
  }
};

export async function login(req: Request, hash: string | undefined): Promise<Response> {
  if (!hash) return fail(503, 'not-set-up');
  if (req.method !== 'POST') return fail(405, 'method');
  if (!sameSite(req)) return fail(403, 'origin');
  const body = (await req.json().catch(() => null)) as { password?: unknown } | null;
  const password = body?.password;
  if (typeof password !== 'string' || password.length > 200 || !(await passwordMatches(password, hash))) return fail(401, 'password');
  const until = String(Date.now() + DAYS * 86_400_000);
  return json(200, { ok: true }, { 'Set-Cookie': cookie(`${until}.${sign(until, hash)}`, DAYS * 86_400) });
}

// ---- the kittens ----
const url = (base: string, id: string) => {
  const [, name, type] = ASSET.exec(id) ?? [];
  return name ? `${base}/${name}.${type}?w=800&auto=format` : '';
};
const refs = (row: Row) => [row.photo, ...(row.morePhotos ?? [])].filter((p): p is Image => !!p?.asset?._ref);

const show = (doc: Doc | undefined, base: string) => ({
  rev: doc?._rev ?? null,
  kittens: (doc?.kittens ?? []).map((row) => {
    const written = /^Reserved\b[,\s]*/i; // before the choice existed it was written in front of the few words (see src/data/litters.ts)
    const line = row.line ?? '';
    return {
      key: row._key,
      name: row.name ?? '',
      status: (row.status ?? (written.test(line) ? 'reserved' : 'available')) === 'reserved' ? 'reserved' : 'available',
      line: line.replace(written, ''),
      text: row.text ?? '',
      alt: row.alt ?? '',
      photos: refs(row).map((p) => ({ id: p.asset!._ref, url: url(base, p.asset!._ref) })),
    };
  }),
});

const key = () => randomBytes(6).toString('hex');

/** The list as Sanity keeps it, or null when what came is not a list of kittens. What the panel does not know of a kitten (a crop set in the Studio) stays. */
export function toRows(input: unknown, old: Row[]): Row[] | null {
  if (!Array.isArray(input) || input.length > MAX_KITTENS) return null;
  const used = new Set<string>();
  const rows: Row[] = [];
  for (const k of input as Record<string, unknown>[]) {
    if (!k || typeof k !== 'object') return null;
    const texts: Record<string, string> = {};
    for (const [name, max] of Object.entries(LIMITS)) {
      const value = k[name] ?? '';
      if (typeof value !== 'string' || value.length > max) return null;
      texts[name] = value.trim();
    }
    if (!texts.name || (k.status !== 'available' && k.status !== 'reserved')) return null;
    const ids = k.photos;
    if (!Array.isArray(ids) || ids.length > 3 || !ids.every((id) => typeof id === 'string' && ASSET.test(id))) return null;
    const before = old.find((row) => row._key === k.key && !used.has(row._key));
    const known = before ? refs(before) : [];
    const image = (id: string): Image => {
      const { _key, ...same } = known.find((p) => p.asset!._ref === id) ?? { _type: 'image', asset: { _type: 'reference', _ref: id } };
      return same as Image;
    };
    const row: Row = { ...before, _key: before?._key ?? key(), _type: 'kitten', name: texts.name, status: k.status };
    used.add(row._key);
    for (const name of ['line', 'text', 'alt'] as const) {
      if (texts[name]) row[name] = texts[name];
      else delete row[name];
    }
    const [main, ...more] = ids as string[];
    if (main) row.photo = image(main);
    else delete row.photo;
    if (more.length) row.morePhotos = more.map((id) => ({ ...image(id), _key: key() }));
    else delete row.morePhotos;
    rows.push(row);
  }
  return rows;
}

export async function panel(req: Request, hash: string | undefined, store: Store | null): Promise<Response> {
  if (!hash || !store) return fail(503, 'not-set-up');
  const what = `${req.method} ${new URL(req.url).pathname.replace(/^\/api\/panel\/|\/$/g, '')}`;
  if (req.method !== 'GET' && !sameSite(req)) return fail(403, 'origin');
  if (what === 'POST logout') return json(200, { ok: true }, { 'Set-Cookie': cookie('', 0) });
  if (!signedIn(req, hash)) return fail(401, 'signed-out');
  try {
    if (what === 'GET kittens') return json(200, show(await store.read(), store.base));

    if (what === 'POST kittens') {
      const body = (await req.json().catch(() => null)) as { rev?: unknown; kittens?: unknown } | null;
      const doc = await store.read();
      if ((doc?._rev ?? null) !== body?.rev) return fail(409, 'changed');
      const rows = toRows(body?.kittens, doc?.kittens ?? []);
      if (!rows) return fail(400, 'kittens');
      await store.write(doc?._rev ?? null, rows);
      return json(200, show(await store.read(), store.base));
    }

    if (what === 'POST photo') {
      const photo = Buffer.from(await req.arrayBuffer());
      if (photo.length > MAX_PHOTO) return fail(413, 'too-large');
      if (photo[0] !== 0xff || photo[1] !== 0xd8) return fail(400, 'photo'); // the panel always sends a JPEG
      const id = await store.upload(photo);
      return json(200, { id, url: url(store.base, id) });
    }
    return fail(404, 'unknown');
  } catch (e) {
    if ((e as { statusCode?: number }).statusCode === 409) return fail(409, 'changed');
    console.error('[panel]', what, (e as Error).message);
    return fail(502, 'sanity');
  }
}
