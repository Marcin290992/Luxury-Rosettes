// Android: a spot of the coat (a photo cut by `clip-path: url(#…)`, an SVG path) was drawn empty for a frame now and then, its dotted line alone
// on the screen: seen on a screen recording of an Android tablet, in the story's photos as their shapes began to morph. So there the same shape is
// given to the photo as a CSS polygon, which needs nothing from the SVG at the moment of drawing. The path stays the one source: when it is
// morphed, the polygon follows in the same frame.
import { isAndroid } from './android';

const STEPS = 8; // points on each curve of the outline (a spot has 12 curves: no corners to be seen)

function polygon(d: string, grown: string) {
  const [sx, sy = sx] = (/scale\(([^)]+)\)/.exec(grown)?.[1] ?? '1 1').trim().split(/[\s,]+/).map(Number); // (always from the middle of the box)
  const from = (v: number, s: number) => (50 + (v - 50) * s).toFixed(2);
  const n = (d.match(/-?\d*\.?\d+(?:e-?\d+)?/gi) ?? []).map(Number); // M x y, then C and six numbers for each curve
  const points: string[] = [];
  let x = n[0];
  let y = n[1];
  for (let i = 2; i + 5 < n.length; i += 6) {
    const [x1, y1, x2, y2, x3, y3] = n.slice(i, i + 6);
    for (let s = 1; s <= STEPS; s++) {
      const t = s / STEPS;
      const u = 1 - t;
      const at = (a: number, b: number, c: number, e: number) => (u * u * u * a + 3 * u * u * t * b + 3 * u * t * t * c + t * t * t * e) * 100;
      points.push(`${from(at(x, x1, x2, x3), sx)}% ${from(at(y, y1, y2, y3), sy)}%`);
    }
    x = x3;
    y = y3;
  }
  return points.length ? `polygon(${points.join(',')})` : '';
}

export function initAndroidSpots() {
  if (!isAndroid) return;
  const watchers: MutationObserver[] = [];
  const done: HTMLElement[] = [];
  // two frames on: the page's scenes have set themselves up, and their styles say which photos are cut
  let frame = requestAnimationFrame(() => {
    frame = requestAnimationFrame(() => {
      document.querySelectorAll<HTMLElement>('body *').forEach((el) => {
        if (el instanceof SVGElement) return;
        const id = /^url\(["']?#([^"')]+)/.exec(getComputedStyle(el).clipPath)?.[1];
        const clip = id ? document.getElementById(id) : null;
        const path = clip?.getAttribute('clipPathUnits') === 'objectBoundingBox' ? clip.querySelector('path') : null;
        if (!path) return;
        const draw = () => {
          const shape = polygon(path.getAttribute('d') ?? '', path.getAttribute('transform') ?? '');
          if (shape) el.style.clipPath = shape;
        };
        draw();
        const watcher = new MutationObserver(draw);
        watcher.observe(path, { attributes: true, attributeFilter: ['d', 'transform'] });
        watchers.push(watcher);
        done.push(el);
      });
    });
  });
  return () => {
    cancelAnimationFrame(frame);
    watchers.forEach((w) => w.disconnect());
    done.forEach((el) => (el.style.clipPath = ''));
  };
}
