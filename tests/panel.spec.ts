import { expect, test, type Page } from '@playwright/test';
import { hashPassword, login, panel, type Doc, type Store } from '../netlify/lib/panel';
import { shot } from './helpers';

// The breeder's panel with the real server code (netlify/lib/panel.ts) and a Sanity made of memory: nothing here touches the real list.
const PASSWORD = 'right-password';
const SITE = 'http://localhost:4399';
const ID = (n: number) => `image-${String(n).repeat(40)}-1200x1600-jpg`;
const PHOTO = 'src/assets/img/kittens/pair.webp';

const memory = () => {
  const crop = { _type: 'sanity.imageCrop', top: 0.1, bottom: 0, left: 0, right: 0 };
  const image = (n: number) => ({ _type: 'image' as const, asset: { _type: 'reference' as const, _ref: ID(n) } });
  let doc: Doc = {
    _id: 'kittensPage', _type: 'kittensPage', _rev: 'r1',
    kittens: [
      { _key: 'a', _type: 'kitten', name: 'Emma', status: 'available', line: 'Gentle girl', text: 'Likes laps.', photo: { ...image(1), crop } },
      { _key: 'b', _type: 'kitten', name: 'Elsa', line: 'Reserved, curious girl', photo: image(2), morePhotos: [{ ...image(3), _key: 'm' }] },
    ],
  };
  const uploads: Buffer[] = [];
  const store: Store = {
    base: 'https://cdn.sanity.io/images/x/production',
    read: async () => structuredClone(doc),
    async write(rev, kittens) {
      if (rev !== doc._rev) throw Object.assign(new Error('conflict'), { statusCode: 409 });
      doc = { ...doc, kittens, _rev: `r${Number(doc._rev.slice(1)) + 1}` };
      return doc._rev;
    },
    async upload(photo) {
      uploads.push(photo);
      return ID(4 + uploads.length);
    },
  };
  return { store, uploads, get doc() { return doc; }, touch: () => (doc = { ...doc, _rev: 'r99' }) };
};

async function start(page: Page) {
  const sanity = memory();
  const hash = await hashPassword(PASSWORD);
  const state = { cookie: '', offline: false };
  await page.route(/cdn\.sanity\.io/, (r) => r.fulfill({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="30" height="40"><rect width="30" height="40" fill="#b98"/></svg>' }));
  await page.route('**/api/**', async (route) => {
    if (state.offline) return route.abort();
    const r = route.request();
    const post = r.method() === 'POST';
    const req = new Request(r.url(), { method: r.method(), headers: { cookie: state.cookie, ...(post ? { origin: SITE } : {}) }, body: post ? new Uint8Array(r.postDataBuffer() ?? []) : undefined });
    const res = r.url().includes('panel-login') ? await login(req, hash) : await panel(req, hash, sanity.store);
    const set = res.headers.get('set-cookie');
    if (set) state.cookie = set.split(';')[0];
    await route.fulfill({ status: res.status, contentType: 'application/json', body: await res.text() });
  });
  await page.goto('/panel/');
  return { sanity, state, hash };
}
const signIn = async (page: Page, password = PASSWORD) => {
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
};
const names = (page: Page) => page.locator('.kitten h2').allTextContents();

for (const [width, height] of [[390, 844], [1440, 900]]) {
  test(`panel: the whole way ${width}x${height}`, async ({ page }, info) => {
    await page.setViewportSize({ width, height });
    const { sanity } = await start(page);
    await signIn(page, 'wrong');
    await expect(page.getByText('That password is not right.')).toBeVisible();
    await page.screenshot({ path: shot(info.project.name, `panel-login-${width}`) });
    await signIn(page);
    await expect(page.getByText('1 available, 1 reserved')).toBeVisible();
    expect(await names(page)).toEqual(['Emma', 'Elsa']);

    // a new kitten, with a photo of another kind than JPEG
    await page.getByRole('button', { name: 'Add kitten' }).click();
    await page.locator('#file').setInputFiles(PHOTO);
    await expect(page.locator('#photos img')).toHaveCount(1);
    expect(sanity.uploads[0].subarray(0, 2).toString('hex')).toBe('ffd8');
    await page.getByLabel('Name').fill('Nala');
    await page.getByRole('button', { name: 'Done' }).click();
    // Emma is reserved and moves down
    await page.locator('.kitten').first().getByRole('radio', { name: 'Reserved' }).check();
    await page.getByRole('button', { name: 'Move Emma down' }).click();
    await page.screenshot({ path: shot(info.project.name, `panel-list-${width}`) });
    expect(sanity.doc._rev, 'nothing is written before Publish').toBe('r1');
    await page.getByRole('button', { name: 'Publish' }).click();
    await expect(page.getByText(/^Published\./)).toBeVisible();
    await expect(page.locator('#publish')).toBeHidden();
    const rows = sanity.doc.kittens!;
    expect(rows.map((k) => [k._key, k.name, k.status, k.line])).toEqual([['b', 'Elsa', 'reserved', 'curious girl'], ['a', 'Emma', 'reserved', 'Gentle girl'], [rows[2]._key, 'Nala', 'available', undefined]]);
    expect(rows[1].photo!.crop, 'a crop set in the Studio stays').toBeTruthy();
    expect(rows[0].morePhotos).toHaveLength(1);
    expect(rows[2].photo!.asset!._ref).toBe(ID(5));

    // gone from the page
    await page.getByRole('button', { name: 'Edit Elsa' }).click();
    await page.getByRole('button', { name: 'Remove from the page' }).click();
    await page.locator('#ask-yes').click();
    await page.getByRole('button', { name: 'Publish' }).click();
    await expect.poll(() => sanity.doc.kittens!.map((k) => k.name)).toEqual(['Emma', 'Nala']);

    await page.getByRole('button', { name: 'Sign out' }).click();
    await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible();
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible();
  });
}

test('panel: no internet, a list changed elsewhere, a session that has ended', async ({ page }) => {
  const { sanity, state } = await start(page);
  await signIn(page);
  const publish = page.getByRole('button', { name: 'Publish' });
  await page.locator('.kitten').first().getByRole('radio', { name: 'Reserved' }).check();
  state.offline = true;
  await publish.click();
  await expect(page.getByText('Not published. Check your internet connection and try again.')).toBeVisible();
  await expect(publish).toBeEnabled();
  state.offline = false;

  state.cookie = '';
  await publish.click();
  await expect(page.getByText('Please sign in again. Your changes are still here.')).toBeVisible();
  await signIn(page);
  await expect(page.getByText('0 available, 2 reserved')).toBeVisible();

  sanity.touch();
  await publish.click();
  await expect(page.getByText('The list has changed')).toBeVisible();
  expect(sanity.doc.kittens![0].status, 'the newer list is not written over').toBe('available');
  await page.locator('#ask-yes').click();
  await expect(page.getByText('1 available, 1 reserved')).toBeVisible();
  await page.locator('.kitten').first().getByRole('radio', { name: 'Reserved' }).check();
  await publish.click();
  await expect(page.getByText(/^Published\./)).toBeVisible();
});

test('panel: the server lets nobody else in', async () => {
  const { store } = memory();
  const hash = await hashPassword(PASSWORD);
  const ask = (path: string, init: RequestInit = {}) => new Request(`${SITE}/api/${path}`, init);
  const post = (path: string, body: BodyInit, headers: Record<string, string> = {}) => ask(path, { method: 'POST', body, headers: { origin: SITE, ...headers } });
  const status = async (r: Request) => (await panel(r, hash, store)).status;

  expect(await status(ask('panel/kittens'))).toBe(401);
  expect(await status(post('panel/kittens', '{}'))).toBe(401);
  expect(await status(post('panel/photo', 'x'))).toBe(401);
  const forever = String(Date.now() + 1e10);
  expect(await status(ask('panel/kittens', { headers: { cookie: `lr_panel=${forever}.${'0'.repeat(64)}` } }))).toBe(401);
  expect((await login(post('panel-login', '{"password":""}'), hash)).status).toBe(401);
  expect((await login(post('panel-login', JSON.stringify({ password: PASSWORD }), { origin: 'https://elsewhere.example' }), hash)).status).toBe(403);
  expect((await login(post('panel-login', '{}'), undefined)).status).toBe(503);

  const set = (await login(post('panel-login', JSON.stringify({ password: PASSWORD })), hash)).headers.get('set-cookie')!;
  expect(set).toMatch(/HttpOnly; Secure; SameSite=Strict/);
  const cookie = set.split(';')[0];
  expect(await status(ask('panel/kittens', { headers: { cookie } }))).toBe(200);
  expect((await panel(ask('panel/kittens', { headers: { cookie } }), await hashPassword('new'), store)).status, 'a new password ends the session').toBe(401);
  expect(await status(post('panel/kittens', '{}', { cookie, origin: 'https://elsewhere.example' }))).toBe(403);
  expect(await status(post('panel/photo', 'not a photo', { cookie }))).toBe(400);
  const kitten = { name: 'X', status: 'available', photos: [ID(1)] };
  for (const bad of [{ ...kitten, name: '' }, { ...kitten, status: 'sold' }, { ...kitten, photos: ['file-1'] }, { ...kitten, text: 'x'.repeat(6000) }, null]) {
    expect(await status(post('panel/kittens', JSON.stringify({ rev: 'r1', kittens: [bad] }), { cookie }))).toBe(400);
  }
});
