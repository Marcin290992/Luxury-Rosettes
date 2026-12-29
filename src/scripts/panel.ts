// The breeder's panel (pages/panel.astro): the list of kittens is read from the server, changed here, and sent back whole when "Publish" is pressed. The
// server (netlify/lib/panel.ts) checks the password and writes to Sanity; Sanity then has the site built anew.

type Photo = { id: string; url: string };
type Kitten = { key: string; name: string; status: 'available' | 'reserved'; line: string; text: string; alt: string; photos: Photo[] };
type List = { rev: string | null; kittens: Kitten[] };

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const MAX_PHOTOS = 3;
const PHOTO_SIDE = 2400; // px, the longer side of a photo that is sent (the site itself shows it smaller)
const PHOTO_BYTES = 3_800_000; // what the server takes
let nextId = 1; // a kitten that is not on the server yet has a key of this page's own ("new-1")
let rev: string | null = null; // the version of the list this page has read
let published: Kitten[] = [];
let kittens: Kitten[] = [];
let loaded = false;
let busy = false;

// ---- the server ----
class Refused extends Error {
  constructor(public status: number) {
    super(`refused: ${status}`); // status 0: no answer at all (no internet)
  }
}
async function call<T>(path: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api/${path}`, {
      method: body === undefined ? 'GET' : 'POST',
      body: body === undefined ? undefined : body instanceof ArrayBuffer ? body : JSON.stringify(body),
      headers: body === undefined || body instanceof ArrayBuffer ? {} : { 'Content-Type': 'application/json' },
    });
  } catch {
    throw new Refused(0);
  }
  if (!res.ok) throw new Refused(res.status);
  try {
    return (await res.json()) as T;
  } catch {
    throw new Refused(503); // a page instead of an answer: the functions are not running here (`npm run dev`)
  }
}
const why = (e: unknown) => {
  const status = e instanceof Refused ? e.status : -1;
  if (status === 0) return 'Check your internet connection and try again.';
  if (status === 503) return 'The panel is not set up yet.';
  return 'Something went wrong. Please try again in a moment.';
};
const take = (list: List) => {
  rev = list.rev;
  published = list.kittens;
  kittens = structuredClone(published);
  loaded = true;
};

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> = {}, ...children: (Node | string)[]) => {
  const node: HTMLElement = document.createElement(tag);
  Object.assign(node, props);
  node.append(...children);
  return node as HTMLElementTagNameMap[K];
};

let toastTimer = 0;
const toast = (text: string) => {
  $('toast').textContent = text;
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => ($('toast').textContent = ''), 8000);
};

const ask = (title: string, text: string, yes: string, no = 'Cancel') =>
  new Promise<boolean>((resolve) => {
    const dialog = $<HTMLDialogElement>('ask');
    $('ask-title').textContent = title;
    $('ask-text').textContent = text;
    $('ask-yes').textContent = yes;
    $('ask-no').textContent = no;
    dialog.returnValue = '';
    dialog.addEventListener('close', () => resolve(dialog.returnValue === 'yes'), { once: true });
    dialog.showModal();
  });

// ---- the list ----
const changed = () => JSON.stringify(kittens) !== JSON.stringify(published);

const arrow = (up: boolean) => {
  const span = el('span');
  span.innerHTML = `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${up ? 'M12 19V5M6 11l6-6 6 6' : 'M12 5v14M6 13l6 6 6-6'}"/></svg>`;
  return span.firstElementChild!;
};

const drawBar = () => {
  const free = kittens.filter((k) => k.status === 'available').length;
  $('count').textContent = kittens.length ? `${free} available, ${kittens.length - free} reserved` : '';
  $('publish').hidden = !changed();
  $('publish-text').textContent = busy ? 'Publishing…' : 'Your changes are not on the website yet.';
  $<HTMLButtonElement>('publish-go').disabled = $<HTMLButtonElement>('discard').disabled = busy;
};

const move = (index: number, by: number) => {
  const [k] = kittens.splice(index, 1);
  kittens.splice(index + by, 0, k);
  draw();
  // the focus stays with the kitten that was moved
  const buttons = $('list').children[index + by].querySelectorAll<HTMLButtonElement>('.order button');
  const same = buttons[by < 0 ? 0 : 1];
  (same.disabled ? buttons[by < 0 ? 1 : 0] : same).focus();
};

const row = (k: Kitten, i: number) => {
  const choice = (value: Kitten['status'], label: string) => {
    const input = el('input', { type: 'radio', name: `status-${k.key}`, value, checked: k.status === value });
    input.addEventListener('change', () => {
      k.status = value;
      drawBar();
    });
    return el('label', {}, input, el('span', { textContent: label }));
  };
  const status = el('div', { className: 'switch', role: 'radiogroup', ariaLabel: `Status of ${k.name}` }, choice('available', 'Available'), choice('reserved', 'Reserved'));
  const step = (by: number) => {
    const b = el('button', { type: 'button', ariaLabel: `Move ${k.name} ${by < 0 ? 'up' : 'down'}`, disabled: !kittens[i + by] }, arrow(by < 0));
    b.addEventListener('click', () => move(i, by));
    return b;
  };
  const edit = el('button', { type: 'button', className: 'btn quiet', textContent: 'Edit', ariaLabel: `Edit ${k.name}` });
  edit.addEventListener('click', () => openEditor(k));
  return el(
    'li',
    { className: 'kitten' },
    k.photos[0] ? el('img', { className: 'thumb', src: k.photos[0].url, alt: '' }) : el('div', { className: 'thumb' }),
    el('div', {}, el('h2', { textContent: k.name }), el('p', { className: 'soft', textContent: k.line })),
    status,
    el('div', { className: 'tools' }, edit, el('div', { className: 'order' }, step(-1), step(1))),
  );
};

function draw() {
  $('list').replaceChildren(...kittens.map(row));
  $('list').hidden = !kittens.length;
  $('empty').hidden = !!kittens.length;
  drawBar();
}

// ---- one kitten ----
const editor = $<HTMLDialogElement>('editor');
const form = $<HTMLFormElement>('editor-form');
const file = $<HTMLInputElement>('file');
let editing: Kitten | null = null; // null: a new one
let photos: Photo[] = [];
let sending = 0; // photos on their way to the server
let opened = 0; // counts the openings of the editor: a photo that arrives after it was closed belongs to nobody
let before = '';

const field = (name: string) => form.elements.namedItem(name) as HTMLInputElement;
const read = () => ({
  name: field('name').value.trim(),
  status: (form.elements.namedItem('status') as RadioNodeList).value as Kitten['status'],
  line: field('line').value.trim(),
  text: field('text').value.trim(),
  alt: field('alt').value.trim(),
  photos: [...photos],
});

const drawPhotos = () => {
  const boxes = photos.map((photo, i) => {
    const label = i ? `photo ${i + 1}` : 'main photo';
    const remove = el('button', { type: 'button', textContent: 'Remove', ariaLabel: `Remove ${label}` });
    remove.addEventListener('click', () => {
      photos.splice(i, 1);
      drawPhotos();
      $('photos').querySelector<HTMLButtonElement>('button')?.focus();
    });
    return el('div', { className: 'photo' }, el('img', { className: 'thumb', src: photo.url, alt: label }), remove);
  });
  if (photos.length < MAX_PHOTOS) {
    const add = el('button', { type: 'button', className: 'slot', textContent: sending ? 'Uploading…' : 'Add photo', disabled: sending > 0 });
    add.addEventListener('click', () => file.click());
    boxes.push(el('div', { className: 'photo' }, add));
  }
  $('photos').replaceChildren(...boxes);
  if (photos.length) photoError('');
  $<HTMLButtonElement>('done').disabled = sending > 0;
};
function photoError(text: string) {
  $('photo-error').textContent = text;
  $('photo-error').hidden = !text;
}

/** A photo from the phone as a JPEG of a sensible size (a phone's own is often larger than the server takes). */
async function shrink(picked: File): Promise<Blob> {
  const image = await createImageBitmap(picked);
  let scale = Math.min(1, PHOTO_SIDE / Math.max(image.width, image.height));
  const canvas = el('canvas');
  for (let quality = 0.88; ; quality -= 0.1) {
    canvas.width = Math.round(image.width * scale);
    canvas.height = Math.round(image.height * scale);
    const c = canvas.getContext('2d')!;
    c.fillStyle = '#fff'; // under a picture with holes in it
    c.fillRect(0, 0, canvas.width, canvas.height);
    c.drawImage(image, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/jpeg', quality));
    if (!blob) throw new Error('no picture');
    if (blob.size <= PHOTO_BYTES || quality < 0.5) return blob;
    scale *= 0.85;
  }
}

file.addEventListener('change', async () => {
  const picked = file.files?.[0];
  file.value = '';
  if (!picked) return;
  const mine = opened;
  photoError('');
  sending++;
  drawPhotos();
  let error = '';
  try {
    const small = await shrink(picked).catch(() => null);
    if (!small) error = 'This file could not be opened as a photo. Try another one.';
    else {
      const photo = await call<Photo>('panel/photo', await small.arrayBuffer());
      if (mine === opened && !photos.some((p) => p.id === photo.id)) photos.push(photo);
    }
  } catch (e) {
    if (e instanceof Refused && e.status === 401) signInAgain();
    error = e instanceof Refused && e.status === 401 ? 'Sign in and add the photo again.' : `The photo was not added. ${why(e)}`;
  }
  if (mine !== opened) return;
  sending = 0;
  drawPhotos();
  if (error) photoError(error);
});

const nameError = (on: boolean) => {
  $('name-error').hidden = !on;
  field('name').setAttribute('aria-invalid', String(on));
};

function openEditor(k: Kitten | null) {
  editing = k;
  opened++;
  sending = 0;
  $('editor-title').textContent = k ? `Edit ${k.name}` : 'Add kitten';
  $('remove').hidden = !k;
  field('name').value = k?.name ?? '';
  field('line').value = k?.line ?? '';
  field('text').value = k?.text ?? '';
  field('alt').value = k?.alt ?? '';
  (form.elements.namedItem('status') as RadioNodeList).value = k?.status ?? 'available';
  photos = [...(k?.photos ?? [])];
  nameError(false);
  photoError('');
  drawPhotos();
  before = JSON.stringify(read());
  editor.showModal();
  form.querySelector('.sheet-body')!.scrollTop = 0;
}

const closeEditor = async () => {
  if ((sending || JSON.stringify(read()) !== before) && !(await ask('Leave without keeping your changes?', 'What you changed on this kitten will be lost.', 'Leave', 'Keep editing'))) return;
  opened++;
  editor.close();
};
editor.addEventListener('cancel', (e) => {
  if (e.target !== editor) return;
  e.preventDefault(); // Escape asks as well
  void closeEditor();
});
editor.querySelector('[data-close]')!.addEventListener('click', () => void closeEditor());
field('name').addEventListener('input', () => nameError(false));

form.addEventListener('submit', (e) => {
  e.preventDefault();
  if (sending) return;
  const values = read();
  nameError(!values.name);
  photoError(values.photos.length ? '' : 'Add at least one photo.');
  if (!values.photos.length) return $('photos').querySelector('button')?.focus();
  if (!values.name) return field('name').focus();
  if (editing) Object.assign(editing, values);
  else kittens.push({ key: `new-${nextId++}`, ...values });
  editor.close();
  draw();
});

$('remove').addEventListener('click', async () => {
  const k = editing;
  if (!k || !(await ask(`Remove ${k.name}?`, 'The kitten leaves the page when you publish.', 'Remove'))) return;
  kittens = kittens.filter((x) => x !== k);
  editor.close();
  draw();
  $('title').focus();
});

// ---- publishing ----
$('add').addEventListener('click', () => openEditor(null));
$('discard').addEventListener('click', async () => {
  if (!(await ask('Undo all changes?', 'The list goes back to what is on the website now.', 'Undo all'))) return;
  kittens = structuredClone(published);
  draw();
});
$('publish-go').addEventListener('click', async () => {
  busy = true;
  $('app').inert = true;
  drawBar();
  let text = '';
  try {
    take(await call<List>('panel/kittens', { rev, kittens: kittens.map((k) => ({ ...k, photos: k.photos.map((p) => p.id) })) }));
    text = 'Published. The website shows it in a few minutes.';
  } catch (e) {
    const status = e instanceof Refused ? e.status : -1;
    if (status === 401) signInAgain();
    else if (status === 409) void reload();
    else text = `Not published. ${why(e)}`;
  }
  busy = false;
  $('app').inert = false;
  draw();
  if (text) toast(text);
});
// somebody (another phone, the Studio) has changed the list since this page read it
async function reload() {
  if (!(await ask('The list has changed', 'It was updated somewhere else after you opened this page. Load the new list and make your changes again.', 'Load the new list', 'Not now'))) return;
  try {
    take(await call<List>('panel/kittens'));
    draw();
  } catch (e) {
    toast(why(e));
  }
}

// ---- signing in and out ----
const show = (what: 'login' | 'app') => {
  $('wait').hidden = true;
  $('login').hidden = what !== 'login';
  $('app').hidden = what !== 'app';
  scrollTo(0, 0);
};
const loginError = (text: string) => {
  $('login-error').textContent = text;
  $('login-error').hidden = !text;
};
// the 30 days are over in the middle of the work: what was changed stays on this page and is there again after signing in
let resume = false; // a kitten was open in the editor: it opens again as it was
function signInAgain() {
  resume = editor.open;
  editor.close();
  show('login');
  loginError('Please sign in again. Your changes are still here.');
}
const start = async () => {
  if (!loaded) take(await call<List>('panel/kittens'));
  show('app');
  draw();
};
const loginForm = $<HTMLFormElement>('login-form');
loginForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const go = $<HTMLButtonElement>('login-go');
  const password = loginForm.elements.namedItem('password') as HTMLInputElement;
  loginError('');
  go.disabled = true;
  try {
    await call('panel-login', { password: password.value.trim() });
    await start();
    password.value = '';
    if (resume) editor.showModal();
    else $('title').focus();
    resume = false;
  } catch (err) {
    const status = err instanceof Refused ? err.status : -1;
    loginError(status === 401 ? 'That password is not right.' : status === 429 ? 'Too many tries. Wait a minute and try again.' : why(err));
    if (status === 401) password.select();
  }
  go.disabled = false;
});
$('sign-out').addEventListener('click', async () => {
  if (changed() && !(await ask('Sign out without publishing?', 'Your changes are not on the website yet and will be lost.', 'Sign out'))) return;
  try {
    await call('panel/logout', {});
  } catch (e) {
    return toast(`You are still signed in. ${why(e)}`);
  }
  published = kittens = [];
  loaded = false;
  resume = false;
  loginError('');
  show('login');
});
start().catch((e) => {
  show('login');
  if (!(e instanceof Refused && e.status === 401)) loginError(why(e));
});
window.addEventListener('beforeunload', (e) => {
  if (changed()) e.preventDefault();
});
