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

    track.dataset.live = '';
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
      if (isAndroid) return shrinkByScale(k, tile);
      // before it starts to shrink the photo is simply the whole pin (100%, not a measured pixel size: on a phone the measure taken during the page
      // transition could be stale and left gaps at the sides and the bottom until the first scroll)
      gsap.set(img, {
        width: k === 0 ? '100%' : gsap.utils.interpolate(pin.clientWidth, tile, k),
        height: k === 0 ? '100%' : gsap.utils.interpolate(pin.clientHeight, tile, k),
        borderRadius: gsap.utils.interpolate(0, o.radius, k),
      });
    };

    // Android: a new width and height on every frame had the photo drawn again each time, and it could not keep up (white breaking through at the
    // foot of the screen). There the photo keeps one size, a square that covers the screen (the file is square), and only its scale and its cut
    // change: the graphics card does both without drawing it again. It looks the same.
    let box = '';
    function shrinkByScale(k: number, tile: number) {
      const W = pin.clientWidth;
      const H = pin.clientHeight;
      const S = Math.max(W, H);
      const left = (W - S) / 2;
      const top = (H - S) * 0.45; // (where object-position puts it, see ShrinkIntro.astro)
      const cx = W / 2 - left; // the middle of the screen, on the square
      const cy = H / 2 - top;
      if (box !== `${W}x${H}`) {
        box = `${W}x${H}`;
        gsap.set(img, { left, top, right: 'auto', bottom: 'auto', margin: 0, width: S, height: S, transformOrigin: `${cx}px ${cy}px` });
      }
      const w = gsap.utils.interpolate(W, tile, k);
      const h = gsap.utils.interpolate(H, tile, k);
      const s = Math.max(w, h) / S;
      const cut = (v: number) => `${Math.max(0, v).toFixed(1)}px`;
      const round = gsap.utils.interpolate(0, o.radius, k) / s;
      gsap.set(img, {
        scale: s,
        clipPath: `inset(${cut(cy - h / s / 2)} ${cut(S - cx - w / s / 2)} ${cut(S - cy - h / s / 2)} ${cut(cx - w / s / 2)} round ${round.toFixed(1)}px)`,
      });
    }

    // The opening is the home page's: the photo settles from a slow zoom and the letters of the headline rise out of their windows one after
    // another (the numbers are the hero's, see HERO in settings.ts). It waits for the page transition, which takes ~1s.
    const photo = img.querySelector<HTMLElement>('img');
    const T = HERO.timeline;
    gsap.set(headWords.chars, { yPercent: WORD_HIDDEN });
    if (photo) gsap.set(photo, { scale: HERO.mediaZoom });
    opening = gsap.timeline({ defaults: { ease: 'power3.out' }, delay: 1.05 });
    if (photo) opening.to(photo, { scale: 1, duration: T.zoom }, 0);
    opening.to(headWords.chars, { yPercent: 0, duration: T.chars.dur, stagger: T.chars.stagger }, T.chars.at);

    const state = { p: 0 };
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
