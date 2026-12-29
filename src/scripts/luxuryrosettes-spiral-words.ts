// The words and the stripes of the Luxury Rosettes spiral: two huge words come out of a soft blur almost in their place, drifting in a little from the sides, then
// move on with the scroll, a small line
// fades out as the grid arrives, and stripes rise from the bottom to cover the scene at the end.
// The words come in (`is-in` on the root, see LuxuryRosettesSpiral.astro) once the section is in view AND the page transition is over (Astro keeps
// data-astro-transition on <html> for its length), so the letters do not come out while the page is still sliding in, reduced in size.

import gsap from 'gsap';
import { SplitText } from 'gsap/SplitText';
import { LUXURY_ROSETTES_SPIRAL } from './settings';

// The opening plays once per visit, like the gallery's: coming back to the page in the same session, everything already stands where it ends.
const INTRO_SEEN = 'lr-awards-intro';
export function introSeen(): boolean {
  try {
    return sessionStorage.getItem(INTRO_SEEN) === '1';
  } catch {
    return false;
  }
}
const markSeen = () => {
  try {
    sessionStorage.setItem(INTRO_SEEN, '1');
  } catch {
    /* no storage: it plays every time */
  }
};

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

export interface Words {
  /** Resolves when the page transition is over (at once if there is none), or after a safety delay. */
  afterTransition: Promise<void>;
  /** `px`: pixels scrolled in the track; `vh`: height of the screen; `lineOpacity`: of the small line; `exit`: 0..1 through the stripes. */
  draw(px: number, vh: number, lineOpacity: number, exit: number, wordsOpacity?: number): void;
  dispose(): void;
}

export function createWords(root: HTMLElement, top: HTMLElement, bottom: HTMLElement, line: HTMLElement, stripes: HTMLElement[], seen = false): Words {
  root.classList.toggle('is-seen', seen); // the words are simply there, also while the page slides in
  const big = [top, bottom].map((el) => SplitText.create(el, { type: 'chars', charsClass: 'sp-lit' }));
  big.forEach((split) => (split.chars as HTMLElement[]).forEach((el, i) => (el.style.transitionDelay = `${i * 0.05}s`)));

  const html = document.documentElement;
  let inView = false;
  let over = !html.hasAttribute('data-astro-transition');
  let resolveOver!: () => void;
  const afterTransition = new Promise<void>((resolve) => (resolveOver = resolve));
  // the words arrive by themselves (0 > 1, once): the scroll only takes them on from there
  const enter = { v: seen ? 1 : 0 };
  let entering: gsap.core.Tween | undefined;
  const show = () => {
    root.classList.toggle('is-in', inView && over);
    if (seen || !inView || !over || entering) return;
    entering = gsap.to(enter, { v: 1, duration: LUXURY_ROSETTES_SPIRAL.wordsSecs, ease: 'power2.out' });
    markSeen();
  };
  // how far they come: until the longer one is whole on the screen, with a little air (measured again for another width, and with the web font)
  let rest = 1;
  let restFor = 0;
  const restSlide = () => {
    if (restFor !== window.innerWidth) {
      restFor = window.innerWidth;
      rest = clamp01(Math.max(top.offsetWidth, bottom.offsetWidth) / restFor + 0.06);
    }
    return rest;
  };
  void document.fonts.ready.then(() => (restFor = 0));
  const markOver = () => {
    if (over && !html.hasAttribute('data-astro-transition')) return;
    over = true;
    resolveOver();
    show();
  };
  if (over) resolveOver();

  const watch = new IntersectionObserver(
    ([entry]) => {
      inView = entry.isIntersecting;
      show();
    },
    { rootMargin: '-30% 0px' },
  );
  watch.observe(root);
  const transitionWatch = new MutationObserver(() => {
    if (!html.hasAttribute('data-astro-transition')) markOver();
  });
  if (!over) transitionWatch.observe(html, { attributes: true, attributeFilter: ['data-astro-transition'] });
  const safety = window.setTimeout(markOver, 3000); // never hold the words (or the canvas) back for longer than this

  return {
    afterTransition,
    draw(px, vh, lineOpacity, exit, wordsOpacity = 1) {
      // the big words slide on across the screen with the scroll, from where they came in
      const from = restSlide() - LUXURY_ROSETTES_SPIRAL.wordsDrift * (1 - enter.v);
      const slide = from + (1 - from) * clamp01(px / (vh * 3.2));
      top.style.transform = `translateX(calc(-100% + ${slide * 100}vw))`;
      bottom.style.transform = `translateX(calc(100% - ${slide * 100}vw))`;
      line.style.opacity = String(lineOpacity);
      top.style.opacity = bottom.style.opacity = String(wordsOpacity);
      const n = stripes.length;
      stripes.forEach((s, i) => {
        const start = (0.3 * (n - 1 - i)) / Math.max(n - 1, 1);
        s.style.transform = `scaleY(${clamp01((exit * 0.7 - start) / 0.3)})`;
      });
    },
    dispose() {
      window.clearTimeout(safety);
      entering?.kill();
      watch.disconnect();
      transitionWatch.disconnect();
      big.forEach((split) => split.revert());
      [top, bottom, line, ...stripes].forEach((el) => el.removeAttribute('style'));
      root.classList.remove('is-in', 'is-seen');
    },
  };
}
