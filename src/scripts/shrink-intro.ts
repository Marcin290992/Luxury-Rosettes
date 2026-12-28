// Shrink intro: one pinned screen scrubbed by the scroll. The headline slides up and away and the full-screen photo shrinks to a small
// rounded tile while the next section rises under it: four columns of small photos drifting up at different speeds around a line of text.
// After the Codegrid "Waabi Scroll Animation". The pin is CSS sticky in a tall track, and the next section rises by a negative margin.
// The scroll is smoothed once and everything is drawn from that number, so headline, words and photo always agree. Numbers: SHRINK_INTRO.
// initShrinkIntro(root) returns destroy(). Markup: ShrinkIntro.astro.

import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import { SHRINK_INTRO, WORD_HIDDEN, HERO } from './settings';
import { getScrollY } from './scroller';
import { isAndroid } from './android';
import { Picture, begin, makeCanvas } from './photo-canvas';

gsap.registerPlugin(ScrollTrigger, SplitText);

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const between = (p: number, from: number, to: number) => clamp01((p - from) / (to - from));
// the progress of word `i` of `n` when the whole line goes 0..1 and the words follow one another (the house style: a word rises out of / leaves
// through its own window, one after the other)
const SPREAD = 0.5;
const stagger = (t: number, i: number, n: number) => clamp01((t - (i / n) * SPREAD) / (1 - SPREAD));

export function initShrinkIntro(root: HTMLElement, o = SHRINK_INTRO) {
  const mm = gsap.matchMedia();
  let headWords: SplitText | undefined;
  let opening: gsap.core.Timeline | undefined;

  mm.add('(prefers-reduced-motion: no-preference)', () => {
    const track = root.querySelector<HTMLElement>('.si-hero')!;
    const pin = root.querySelector<HTMLElement>('.si-pin')!;
    const img = root.querySelector<HTMLElement>('.si-img')!;
    const header = root.querySelector<HTMLElement>('.si-header')!;
    const about = root.querySelector<HTMLElement>('.si-about')!;
    const columns = Array.from(root.querySelectorAll<HTMLElement>('.si-col'));
    const photo = img.querySelector<HTMLElement>('img');

    track.dataset.live = '';
    const state = { p: 0 };
    root.style.setProperty('--si-length', String(o.length));
    root.style.setProperty('--si-overlap', String(o.overlap));
    // like every other text of the site, the words sit in their own windows and move through them (no fading)
    headWords = SplitText.create(header.querySelector('h1')!, { type: 'chars,words', mask: 'words', wordsClass: 'si-hword' });

    // everything is drawn from one number, the scroll position of the pinned part (0..1)
    const draw = (p: number) => {
      const narrow = window.innerWidth <= 1000;
      // the headline leaves upward, word after word, each through its own window
      const away = between(p, 0, o.headerEnd);
      const headCount = headWords!.words.length;
      headWords!.words.forEach((word, i) => gsap.set(word, { yPercent: -WORD_HIDDEN * stagger(away, i, headCount) }));

      // the photo shrinks from the whole screen to the tile
      // at the very top the photo is whole, whatever the scrubbed number says: during a page transition that number can still be a stale one from the
      // previous page (the scrub catches up with a delay), and the photo then showed gaps at the sides and the bottom until the first scroll
      const k = getScrollY() <= 2 ? 0 : between(p, o.shrink[0], o.shrink[1]);
      track.style.setProperty('--si-strip', k === 0 ? '1' : '0');
      const tile = !narrow ? o.tile.wide : window.innerWidth >= 700 ? o.tile.tablet : o.tile.narrow;
      if (isAndroid) return shrinkOnCanvas(k, tile);
      // before it starts to shrink the photo is simply the whole pin (100%, not a measured pixel size: on a phone the measure taken during the page
      // transition could be stale and left gaps at the sides and the bottom until the first scroll)
      gsap.set(img, {
        width: k === 0 ? '100%' : gsap.utils.interpolate(pin.clientWidth, tile, k),
        height: k === 0 ? '100%' : gsap.utils.interpolate(pin.clientHeight, tile, k),
        borderRadius: gsap.utils.interpolate(0, o.radius, k),
      });
    };

    // Android: a new width and height on every frame had the photo drawn again each time, and it could not keep up (white breaking through at the
    // foot of the screen). There the shrinking photo is drawn on a canvas (photo-canvas.ts), with the same crop, rounding and shade. It is
    // there from the start, not only once the photo begins to shrink: the change from the one to the other blinked. At the top the photo itself is
    // under it, and is what a page transition takes its picture of.
    const canvas = isAndroid ? makeCanvas() : null;
    const picture = isAndroid ? new Picture(img.querySelector('img')!, () => draw(state.p)) : null;
    let leaving = false;
    let drawn = '';
    const onLeave = () => {
      leaving = true;
      if (canvas) canvas.style.visibility = 'hidden';
      img.style.opacity = '';
    };
    if (canvas) document.addEventListener('astro:before-preparation', onLeave);
    if (canvas) {
      canvas.style.visibility = 'hidden';
      img.after(canvas);
    }
    function shrinkOnCanvas(k: number, tile: number) {
      if (!canvas || !picture?.ready || leaving) return;
      const W = pin.clientWidth;
      const H = pin.clientHeight;
      const w = gsap.utils.interpolate(W, tile, k);
      const h = gsap.utils.interpolate(H, tile, k);
      const x = (W - w) / 2;
      const y = (H - h) / 2;
      const zoom = photo ? Number(gsap.getProperty(photo, 'scale')) || 1 : 1; // (the opening may still be settling)
      const now = [W, H, k, zoom, picture.version].join();
      if (now === drawn) return;
      drawn = now;
      const ctx = begin(canvas, W, H, 1.5); // (the file has no more detail than that on a whole screen)
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, gsap.utils.interpolate(0, o.radius, k));
      ctx.clip();
      ctx.save();
      ctx.translate(W / 2, H / 2);
      ctx.scale(zoom, zoom);
      ctx.translate(-W / 2, -H / 2);
      picture.cover(ctx, x, y, w, h, '50% 45%'); // (object-position in ShrinkIntro.astro)
      ctx.restore();
      const shade = ctx.createLinearGradient(0, y + h, 0, y); // .si-shade
      shade.addColorStop(0, 'rgba(0, 0, 0, 0.7)');
      shade.addColorStop(0.55, 'rgba(0, 0, 0, 0.1)');
      shade.addColorStop(1, 'rgba(0, 0, 0, 0.35)');
      ctx.fillStyle = shade;
      ctx.fillRect(x, y, w, h);
      canvas.style.visibility = 'inherit';
      img.style.opacity = k === 0 ? '' : '0';
    }

    // The opening is the home page's: the photo settles from a slow zoom and the letters of the headline rise out of their windows one after
    // another (the numbers are the hero's, see HERO in settings.ts). It waits for the page transition, which takes ~1s.
    const T = HERO.timeline;
    gsap.set(headWords.chars, { yPercent: WORD_HIDDEN });
    if (photo) gsap.set(photo, { scale: HERO.mediaZoom });
    opening = gsap.timeline({ defaults: { ease: 'power3.out' }, delay: 1.05, onUpdate: () => canvas && draw(state.p) });
    if (photo) opening.to(photo, { scale: 1, duration: T.zoom }, 0);
    opening.to(headWords.chars, { yPercent: 0, duration: T.chars.dur, stagger: T.chars.stagger }, T.chars.at);

    draw(0);
    const scrubbed = gsap.to(state, {
      p: 1,
      ease: 'none',
      onUpdate: () => draw(state.p),
      scrollTrigger: { trigger: track, start: 'top top', end: 'bottom bottom', scrub: o.scrub, invalidateOnRefresh: true, onRefresh: () => draw(state.p) },
    });

    // After a page transition the scroll is put back to the top while the page is still being built, and the scrubbed photo could stay a little shrunk
    // (gaps at the sides and the bottom) although the page is at its top. A few checks while the page settles: at the top, the photo is whole again.
    const settle = () => {
      if (getScrollY() > 2) return;
      scrubbed.progress(0);
      state.p = 0;
      draw(0);
    };
    const settleTimers = [150, 500, 1000, 1800, 3000].map((ms) => window.setTimeout(settle, ms));

    const stopTiles = isAndroid ? Array.from(root.querySelectorAll<HTMLElement>('.si-tile')).map(bakeTile) : [];

    // the columns of photos drift up, each at its own speed (on a narrow screen they stand in a line)
    columns.forEach((col, i) => {
      const c = o.columns[i];
      gsap.fromTo(
        col,
        { x: narrowX(c.x), y: c.from },
        {
          // whatever the screen's height, the tiles have all left it (the columns reach 112% of it) before the next section begins to open
          y: () => Math.min(c.to, -1.2 * about.offsetHeight),
          ease: 'none',
          scrollTrigger: { trigger: about, start: 'top bottom', end: 'bottom top+=10%', scrub: true, invalidateOnRefresh: true },
        },
      );
    });

    // The line of text in the middle stays: the screen is never empty.
    // (the next section is then opened over this one by accordion stripes, see CatSpreads)

    return () => {
      opening?.kill();
      document.removeEventListener('astro:before-preparation', onLeave);
      stopTiles.forEach((stop) => stop());
      canvas?.remove();
      picture?.destroy();
      img.style.opacity = '';
      settleTimers.forEach((t) => window.clearTimeout(t));
      delete track.dataset.live;
      track.style.removeProperty('--si-strip');
      root.style.removeProperty('--si-length');
      root.style.removeProperty('--si-overlap');
    };

    function narrowX(x: number) {
      return window.innerWidth <= 1000 ? 0 : x;
    }
  });

  return () => {
    mm.revert();
    headWords?.revert();
  };
}

// Android: the small photos rise over the foot of the screen, each with a filter, an opacity and a rounded cut of its own, sixteen of them worked out
// anew on every frame. There each is drawn once, as it is styled, and only moved.
function bakeTile(tile: HTMLElement) {
  const photo = tile.querySelector('img')!;
  photo.loading = 'eager';
  const canvas = makeCanvas();
  const plain = { filter: 'none', opacity: '1', overflow: 'visible', borderRadius: '0', position: 'relative' };
  const clear = () => Object.keys(plain).forEach((key) => (tile.style[key as keyof typeof plain] = ''));
  const paint = () => {
    const w = tile.offsetWidth;
    const h = tile.offsetHeight;
    if (!picture.ready || !w || !h) return;
    clear();
    const { filter, opacity, borderTopLeftRadius } = getComputedStyle(tile);
    const ctx = begin(canvas, w, h);
    ctx.beginPath();
    ctx.roundRect(0, 0, w, h, parseFloat(borderTopLeftRadius) || 0);
    ctx.clip();
    ctx.filter = filter;
    ctx.globalAlpha = Number(opacity);
    picture.cover(ctx, 0, 0, w, h, getComputedStyle(photo).objectPosition);
    Object.assign(tile.style, plain);
    photo.style.visibility = 'hidden';
    if (!canvas.isConnected) tile.appendChild(canvas);
  };
  const picture: Picture = new Picture(photo, paint);
  const sizes = new ResizeObserver(paint);
  sizes.observe(tile);
  return () => {
    sizes.disconnect();
    picture.destroy();
    canvas.remove();
    clear();
    photo.style.visibility = '';
  };
}
