// The kitten photos are cut to the spots (spots.ts, one SVG clipPath each) and open like the second section of the home page: the spot
// starts small in the middle of the frame, the picture zoomed in, and grows to full size as the photo comes up the screen.
// Only `transform` moves: the frame, cut to its spot once and for all, is scaled, and the picture inside is scaled back the other way. (The
// path inside the clipPath used to be rewritten instead: every frame of a scroll painted the photo again, and a Mac stuttered.)
// initKittenExpand(frames) returns destroy(). The CSS holds each frame closed until this runs; with reduced motion nothing is done and the
// spots stay full size.

import { smoothstep } from './math';
import { onPageScroll } from './scroller';
import { KITTEN_EXPAND } from './settings';

export function initKittenExpand(frames: HTMLElement[], c = KITTEN_EXPAND): (() => void) | undefined {
  if (!frames.length || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const media = frames.map((f) => f.querySelector<HTMLElement>('img'));
  const rings = frames.map((f) => f.querySelector<SVGElement>('.spot-ring')); // the dotted line comes in as the spot opens
  let raf = 0;

  const apply = () => {
    raf = 0;
    const vh = window.innerHeight;
    frames.forEach((frame, i) => {
      // the frame at full size: it is scaled about its middle, so the middle stays put and the height is the one in the layout
      const box = frame.getBoundingClientRect();
      const height = frame.offsetHeight;
      const top = (box.top + box.bottom - height) / 2;
      let p = 1;
      if (top + height > 0 && top < vh) {
        const startTop = vh * c.from; // frame top here: closed
        const endTop = vh * c.to - height / 2; // frame top here: open
        p = Math.min(1, Math.max(0, (startTop - top) / (startTop - endTop || 1)));
      } else if (top >= vh) p = 0;
      const e = smoothstep(0, 1, p);
      const sx = (c.startWidth + (100 - c.startWidth) * e) / 100;
      const sy = (c.startHeight + (100 - c.startHeight) * e) / 100;
      frame.style.transform = `scale(${sx.toFixed(4)}, ${sy.toFixed(4)})`;
      const zoom = c.mediaZoom + (1 - c.mediaZoom) * e;
      const ring = rings[i];
      if (ring) ring.style.opacity = e.toFixed(3);
      const m = media[i];
      if (m) m.style.transform = `scale(${(zoom / sx).toFixed(4)}, ${(zoom / sy).toFixed(4)})`;
    });
  };
  const onScroll = () => {
    if (!raf) raf = requestAnimationFrame(apply);
  };

  const offScroll = onPageScroll(onScroll);
  window.addEventListener('resize', onScroll);
  apply();

  return () => {
    offScroll();
    window.removeEventListener('resize', onScroll);
    if (raf) cancelAnimationFrame(raf);
    frames.forEach((f, i) => {
      f.style.transform = '';
      const m = media[i];
      if (m) m.style.transform = '';
      const ring = rings[i];
      if (ring) ring.style.opacity = '';
    });
  };
}
