// Photos drawn on a canvas, for Android (see android-scenes.ts). A photo that is scaled, cut to a spot or masked is, for the browser, a set of
// tiles and a mask drawn anew on every frame; when Chrome on Android is late with one of them it shows the frame without it (a blink). A canvas
// is one finished picture: it is either the new frame or the last one, never an empty one.
import gsap from 'gsap';

const MAX_DPR = 2;

export const makeCanvas = (css = 'inset:0;width:100%;height:100%') => {
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  canvas.style.cssText = `position:absolute;${css};pointer-events:none`;
  return canvas;
};

/** Sets the canvas to `w` x `h` CSS px, clears it, and returns its context measured in CSS px. */
export function begin(canvas: HTMLCanvasElement, w: number, h: number, maxDpr = MAX_DPR) {
  const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
  const pw = Math.round(w * dpr);
  const ph = Math.round(h * dpr);
  if (canvas.width !== pw) canvas.width = pw;
  if (canvas.height !== ph) canvas.height = ph;
  const ctx = canvas.getContext('2d')!;
  ctx.reset(); // the picture, and the clip and the transform of the frame before
  ctx.setTransform(pw / w, 0, 0, ph / h, 0, 0);
  ctx.imageSmoothingQuality = 'high';
  return ctx;
}

/** A photo kept decoded for as long as it is needed (the browser may throw away the decoded picture of an <img>). */
export class Picture {
  private bitmap?: ImageBitmap;
  private dead = false;
  version = 0;
  constructor(
    readonly img: HTMLImageElement,
    private onReady?: () => void,
  ) {
    img.addEventListener('load', this.read);
    if (img.complete) void this.read();
  }
  private read = async () => {
    if (!this.img.naturalWidth) return;
    try {
      const next = await createImageBitmap(this.img);
      if (this.dead) return next.close();
      this.bitmap?.close();
      this.bitmap = next;
      this.version++;
      this.onReady?.();
    } catch {
      /* not readable yet: the next load tries again */
    }
  };
  get ready() {
    return !!this.bitmap;
  }
  /** Draws the photo as `object-fit: cover` does in a box of w x h at (x, y). */
  cover(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, position: string) {
    const b = this.bitmap;
    if (!b) return;
    const [px = 50, py = 50] = position.split(' ').map(parseFloat);
    const k = Math.max(w / b.width, h / b.height);
    const sw = w / k;
    const sh = h / k;
    ctx.drawImage(b, ((b.width - sw) * px) / 100, ((b.height - sh) * py) / 100, sw, sh, x, y, w, h);
  }
  destroy() {
    this.dead = true;
    this.img.removeEventListener('load', this.read);
    this.bitmap?.close();
    this.bitmap = undefined;
  }
}

// inset(...) as the browser gives it back (one to four percentages), as shares of the box: top, right, bottom, left
function insets(value: string) {
  if (!value.startsWith('inset(')) return [0, 0, 0, 0];
  const [t = 0, r = t, b = t, l = r] = (value.match(/-?[\d.]+(?=%|px)/g) ?? []).map((n) => parseFloat(n) / 100);
  return [t, r, b, l];
}

interface MirrorOptions {
  path?: SVGPathElement | null; // the spot the photos are cut to (objectBoundingBox units)
  onlyMoved?: boolean; // the canvas is shown only while the photo is scaled; at rest the <img> itself is seen
}

/**
 * Draws the <img>s of `host` on one canvas over them, just as they are styled: GSAP goes on moving the <img>s (transform, and on the box round each
 * one opacity and inset clip), and after each of its frames the canvas repeats what they say. Returns destroy().
 */
export function mirror(host: HTMLElement, { path, onlyMoved = false }: MirrorOptions = {}) {
  const pictures = Array.from(host.querySelectorAll('img')).map((img) => new Picture(img));
  const canvas = makeCanvas();
  canvas.style.visibility = 'hidden';
  host.appendChild(canvas);
  let drawn = '';

  const draw = () => {
    const w = host.offsetWidth;
    const h = host.offsetHeight;
    if (!w || !h || getComputedStyle(host).visibility === 'hidden') return;
    const d = path?.getAttribute('d') ?? '';
    if (path && !d) return;
    const grown = path?.getAttribute('transform') ?? '';
    const seen = pictures.flatMap((picture) => {
      const css = getComputedStyle(picture.img);
      const box = picture.img.parentElement === host ? null : getComputedStyle(picture.img.parentElement!);
      if (box && (box.visibility === 'hidden' || box.opacity === '0')) return [];
      return [{ picture, transform: css.transform, origin: css.transformOrigin, position: css.objectPosition, clip: box?.clipPath ?? '', opacity: Number(box?.opacity ?? 1) }];
    });
    if (seen.some((s) => !s.picture.ready)) return; // the <img> stays until its photo is ready
    if (onlyMoved && seen.every((s) => s.transform === 'none' || new DOMMatrix(s.transform).isIdentity)) {
      canvas.style.visibility = 'hidden';
      drawn = '';
      return;
    }
    const state = `${w},${h},${d},${grown}|${seen.map((s) => [pictures.indexOf(s.picture), s.picture.version, s.transform, s.origin, s.position, s.clip, s.opacity].join()).join('|')}`;
    if (state === drawn) return;
    drawn = state;

    const ctx = begin(canvas, w, h);
    if (path) {
      const [sx, sy = sx] = (/scale\(([^)]+)\)/.exec(grown)?.[1] ?? '1 1').trim().split(/[\s,]+/).map(Number);
      const spot = new Path2D();
      spot.addPath(new Path2D(d), new DOMMatrix([w * sx, 0, 0, h * sy, (w * (1 - sx)) / 2, (h * (1 - sy)) / 2]));
      ctx.clip(spot);
    }
    seen.forEach((s) => {
      const [t, r, b, l] = insets(s.clip);
      if (t + b >= 1 || l + r >= 1) return;
      ctx.save();
      ctx.beginPath();
      ctx.rect(l * w, t * h, (1 - l - r) * w, (1 - t - b) * h);
      ctx.clip();
      ctx.globalAlpha = s.opacity;
      const [ox, oy] = s.origin.split(' ').map(parseFloat);
      const m = s.transform === 'none' ? new DOMMatrix() : new DOMMatrix(s.transform);
      ctx.translate(ox, oy);
      ctx.transform(m.a, m.b, m.c, m.d, m.e, m.f);
      ctx.translate(-ox, -oy);
      s.picture.cover(ctx, 0, 0, w, h, s.position);
      ctx.restore();
    });
    canvas.style.visibility = 'inherit';
    if (!onlyMoved) host.dataset.painted = ''; // (Layout.astro: the <img>s and the clip are off from now on)
  };
  gsap.ticker.add(draw);

  return () => {
    gsap.ticker.remove(draw);
    canvas.remove();
    delete host.dataset.painted;
    pictures.forEach((p) => p.destroy());
  };
}
