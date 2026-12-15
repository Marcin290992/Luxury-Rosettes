// Where the page scrolls.
// On a phone or tablet (touch) the page scrolls a full-screen box, #scroll-root (see Layout.astro), not the document, as in a Codegrid demo.
// The document never scrolls, so the browser's address bar never slides in or out, the window never changes height and the page
// transition's snapshot has nothing to jump against (on Chrome Android it was drawn one address-bar height too high); Safari on iOS keeps
// its toolbars still. On a laptop or desktop nothing changes: the window scrolls (smoothed by Lenis).

import { ScrollTrigger } from 'gsap/ScrollTrigger';

export const SCROLL_ROOT = '#scroll-root';

export const innerScroll = () => typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;

if (typeof window !== 'undefined' && innerScroll()) {
  // The element itself, not its selector: a trigger made inside gsap.context() looks selectors up only within the context's scope, and
  // #scroll-root is outside it. The router builds a new #scroll-root with every page, so the default is set again right after each swap
  // (this listener is registered before any component's own, which build their triggers on the same event).
  // The pins are "fixed": the box fills the whole screen, so a fixed pin sits where the window's own pin would.
  const apply = () => {
    const box = document.querySelector<HTMLElement>(SCROLL_ROOT);
    if (box) ScrollTrigger.defaults({ scroller: box, pinType: 'fixed' });
  };
  apply();
  document.addEventListener('astro:after-swap', apply);
  // The box only ever scrolls up and down. overflow-x:hidden still lets Safari move it sideways (restoring a position after going back,
  // the hero's big zoom reaching past the screen edge): the page then looked pushed far to the right. So the sideways offset is put back to 0.
  const keepLeft = () => {
    const box = document.querySelector<HTMLElement>(SCROLL_ROOT);
    if (box && box.scrollLeft !== 0) box.scrollLeft = 0;
  };
  // Not on every scroll event: reading scrollLeft there, right after the scrubs have written their styles, made the browser lay out the whole
  // page again in the middle of the frame, several times a frame (~140 ms of a single swipe on a slow phone). It is checked at most every
  // 100 ms, in a task of its own, when the layout is already done.
  let leftCheck = 0;
  window.addEventListener(
    'scroll',
    (e) => {
      if ((e.target as HTMLElement)?.id !== 'scroll-root' || leftCheck) return;
      leftCheck = window.setTimeout(() => {
        leftCheck = 0;
        keepLeft();
      }, 100);
    },
    { passive: true, capture: true },
  );
  document.addEventListener('astro:after-swap', keepLeft);

  // ---- resets that nobody sees (phones) ----------------------------------------------------------------------------------------------------------
  // (the scrubs keep their own smoothing: with it off the whole page - the hero, the parallax, the rows - followed the finger in steps and lost its fluidity.
  // Only the story and the expand photo follow the scroll exactly, and they say so themselves.)
  // A section that plays when it arrives ('play none none reverse') used to play BACK the moment its start line was crossed upwards, in view and while
  //    the user was already looking at it. Now it is not played back at all: it is put at its start at once, when it is completely off the screen below, so
  //    scrolling back down always shows it from the beginning.
  type Trigger = ScrollTrigger & { scrubDuration?: (v: number | boolean) => void };
  const watched = new Map<Trigger, IntersectionObserver>();
  const tune = () => {
    const live = new Set<Trigger>(ScrollTrigger.getAll() as Trigger[]);
    watched.forEach((io, st) => {
      if (!live.has(st)) {
        io.disconnect();
        watched.delete(st);
      }
    });
    live.forEach((st) => {
      const anim = st.animation as (gsap.core.Animation & { __phoneReset?: boolean }) | undefined;
      const actions = typeof st.vars.toggleActions === 'string' ? st.vars.toggleActions.split(/\s+/) : [];
      if (!anim || !st.trigger || watched.has(st) || actions[3] !== 'reverse') return;
      anim.reverse = () => anim; // no playing back in view ...
      const io = new IntersectionObserver((entries) => {
        entries.forEach((e) => {
          // ... it is put at its start when it is entirely below the screen (the user has scrolled back up past it)
          if (!e.isIntersecting && e.boundingClientRect.top > (e.rootBounds?.height ?? window.innerHeight) * 0.5) anim.progress(0).pause();
        });
      });
      io.observe(st.trigger as Element);
      watched.set(st, io);
    });
  };
  ScrollTrigger.addEventListener('refresh', tune);
  document.addEventListener('astro:page-load', () => window.setTimeout(tune, 400));
}

export const scrollBox = () => (innerScroll() ? document.querySelector<HTMLElement>(SCROLL_ROOT) : null);

/** How far the page is scrolled. */
export const getScrollY = () => scrollBox()?.scrollTop ?? window.scrollY;

/** Puts the page at `y` at once. */
export function setScrollY(y: number) {
  const box = scrollBox();
  if (box) box.scrollTop = y;
  else window.scrollTo(0, y);
}

/** Measures the page now (pins, spacers) and finishes the scrub tweens: the page is what it will be, not on its way there. */
export function settleLayout() {
  try {
    ScrollTrigger.refresh(true);
    ScrollTrigger.update();
    ScrollTrigger.getAll().forEach((st) => st.getTween?.()?.progress(1));
  } catch {
    /* a page without scenes */
  }
}

/** Calls `fn` whenever the page scrolls (a box's scroll event does not reach `window`, but it can be caught on the way down). */
export function onPageScroll(fn: () => void) {
  window.addEventListener('scroll', fn, { passive: true, capture: true });
  return () => window.removeEventListener('scroll', fn, { capture: true } as EventListenerOptions);
}
