// Android: the scenes of the home page whose photos blinked are drawn on canvases (why: photo-canvas.ts). The dive into the eye, the story's spots,
// the photo that comes out of the corridor and the spots of Why Bengals. (Our Cats: shrink-intro.ts and CatSpreads.astro.)
import { isAndroid } from './android';
import { Picture, begin, makeCanvas, mirror } from './photo-canvas';

export function initAndroidScenes() {
  if (!isAndroid || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const stops: (() => void)[] = [];

  const media = document.querySelector<HTMLElement>('.hero-media');
  if (media) stops.push(mirror(media, { onlyMoved: true }));

  for (const [shape, clip] of [['.big', '#clipBig'], ['.small', '#clipSmall']]) {
    const host = document.querySelector<HTMLElement>(`#story ${shape} .clip`);
    if (host) stops.push(mirror(host, { path: document.querySelector<SVGPathElement>(`${clip} path`) }));
  }

  document.querySelectorAll<HTMLElement>('.why-shape[data-clip]').forEach((host) => {
    stops.push(mirror(host, { path: document.querySelector<SVGPathElement>(`#${host.dataset.clip} path`) }));
  });

  const face = document.querySelector<HTMLElement>('.why-img');
  if (face) stops.push(paintFace(face));

  // the picture of the page taken for a page transition is made from the page itself: a canvas could come out at another height in it
  let stopped = false;
  const stop = () => {
    if (stopped) return;
    stopped = true;
    document.removeEventListener('astro:before-preparation', stop);
    stops.forEach((s) => s());
  };
  document.addEventListener('astro:before-preparation', stop);
  return stop;
}

// The face of Why Bengals, its soft edges (a CSS mask) drawn into the picture once. The numbers are those of .why-img img in WhyBengals.astro.
function paintFace(host: HTMLElement) {
  const picture = new Picture(host.querySelector('img')!);
  const canvas = makeCanvas('left:calc(var(--fx) - 0.63 * var(--S));top:var(--top);width:var(--S);height:var(--S)');
  let drawn = '';
  const draw = () => {
    if (!picture.ready) return;
    if (!canvas.isConnected) host.appendChild(canvas);
    const w = canvas.offsetWidth;
    const h = canvas.offsetHeight;
    const state = `${w},${h},${picture.version}`;
    if (!w || !h || state === drawn) return;
    drawn = state;
    const ctx = begin(canvas, w, h);
    picture.cover(ctx, 0, 0, w, h, getComputedStyle(picture.img).objectPosition);
    ctx.globalCompositeOperation = 'destination-in';
    const fade = (x: number, y: number, from: number, to: number) => {
      const g = ctx.createLinearGradient(0, 0, x, y);
      g.addColorStop(0, 'transparent');
      g.addColorStop(from, '#000');
      g.addColorStop(to, '#000');
      g.addColorStop(1, 'transparent');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    };
    fade(w, 0, 0.32, 0.84);
    fade(0, h, 0.1, 0.88);
    ctx.globalCompositeOperation = 'source-over';
    host.dataset.painted = 'face';
  };
  const sizes = new ResizeObserver(draw);
  sizes.observe(host);
  const onLoad = window.setInterval(() => picture.ready && (draw(), window.clearInterval(onLoad)), 200); // (a lazy photo: whenever it has come)
  return () => {
    window.clearInterval(onLoad);
    sizes.disconnect();
    canvas.remove();
    delete host.dataset.painted;
    picture.destroy();
  };
}
