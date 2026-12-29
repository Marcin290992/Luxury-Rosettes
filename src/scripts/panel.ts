// The breeder's panel (pages/panel.astro). ONLY THE LOOK for now: the kittens are samples kept in memory, any password signs in and `save` sends
// nothing. The real one will ask a function on the server, which alone holds the key to Sanity.

type Kitten = { id: number; name: string; status: 'available' | 'reserved'; line: string; text: string; alt: string; photos: string[] };

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const MAX_PHOTOS = 3;
let nextId = 1;
let published: Kitten[] = (JSON.parse(document.body.dataset.kittens ?? '[]') as Omit<Kitten, 'id'>[]).map((k) => ({ ...k, id: nextId++ }));
let kittens: Kitten[] = structuredClone(published);
let busy = false;

/** Will send the list to the server; in the preview it only takes a moment. */
const save = async (_list: Kitten[]) => new Promise<void>((r) => setTimeout(r, 900));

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
  toastTimer = window.setTimeout(() => ($('toast').textContent = ''), 5000);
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
    const input = el('input', { type: 'radio', name: `status-${k.id}`, value, checked: k.status === value });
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
    el('img', { className: 'thumb', src: k.photos[0], alt: '' }),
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
let photos: string[] = [];
let slot = 0;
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
  const boxes = photos.map((src, i) => {
    const label = i ? `photo ${i + 1}` : 'main photo';
    const remove = el('button', { type: 'button', textContent: 'Remove', ariaLabel: `Remove ${label}` });
    remove.addEventListener('click', () => {
      photos.splice(i, 1);
      drawPhotos();
      $('photos').querySelector<HTMLButtonElement>('button')?.focus();
    });
    return el('div', { className: 'photo' }, el('img', { className: 'thumb', src, alt: label }), remove);
  });
  if (photos.length < MAX_PHOTOS) {
    const add = el('button', { type: 'button', className: 'slot', textContent: 'Add photo' });
    add.addEventListener('click', () => {
      slot = photos.length;
      file.click();
    });
    boxes.push(el('div', { className: 'photo' }, add));
  }
  $('photos').replaceChildren(...boxes);
  if (photos.length) $('photo-error').hidden = true;
};

file.addEventListener('change', () => {
  const picked = file.files?.[0];
  file.value = '';
  if (!picked) return;
  if (!picked.type.startsWith('image/')) return toast('That file is not a photo.');
  photos[slot] = URL.createObjectURL(picked);
  drawPhotos();
});

const nameError = (on: boolean) => {
  $('name-error').hidden = !on;
  field('name').setAttribute('aria-invalid', String(on));
};

function openEditor(k: Kitten | null) {
  editing = k;
  $('editor-title').textContent = k ? `Edit ${k.name}` : 'Add kitten';
  $('remove').hidden = !k;
  field('name').value = k?.name ?? '';
  field('line').value = k?.line ?? '';
  field('text').value = k?.text ?? '';
  field('alt').value = k?.alt ?? '';
  (form.elements.namedItem('status') as RadioNodeList).value = k?.status ?? 'available';
  photos = [...(k?.photos ?? [])];
  nameError(false);
  $('photo-error').hidden = true;
  drawPhotos();
  before = JSON.stringify(read());
  editor.showModal();
  form.querySelector('.sheet-body')!.scrollTop = 0;
}

const closeEditor = async () => {
  if (JSON.stringify(read()) !== before && !(await ask('Leave without keeping your changes?', 'What you changed on this kitten will be lost.', 'Leave', 'Keep editing'))) return;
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
  const values = read();
  nameError(!values.name);
  $('photo-error').hidden = !!values.photos.length;
  if (!values.photos.length) return $('photos').querySelector('button')?.focus();
  if (!values.name) return field('name').focus();
  if (editing) Object.assign(editing, values);
  else kittens.push({ id: nextId++, ...values });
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

// ---- publishing, signing in and out ----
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
  const list = structuredClone(kittens);
  await save(list);
  published = list;
  busy = false;
  $('app').inert = false;
  drawBar();
  toast('Preview: this is where your changes would go to the website.');
});

const show = (signedIn: boolean) => {
  $('login').hidden = signedIn;
  $('app').hidden = !signedIn;
  scrollTo(0, 0);
};
$<HTMLFormElement>('login-form').addEventListener('submit', (e) => {
  e.preventDefault();
  (e.target as HTMLFormElement).reset();
  show(true);
  draw();
  $('title').focus();
});
$('sign-out').addEventListener('click', async () => {
  if (changed() && !(await ask('Sign out without publishing?', 'Your changes are not on the website yet and will be lost.', 'Sign out'))) return;
  kittens = structuredClone(published);
  show(false);
});
window.addEventListener('beforeunload', (e) => {
  if (changed()) e.preventDefault();
});
