// Runs a component's setup now and again after every Astro page swap (View Transitions), and tears it down before the swap.
// Bundled <script> tags run only once per visit, so without this a swapped-in page would stay dead and the old page's
// listeners and animations would stay alive. Without the router the swap events never fire and this is just `init()`.

type Destroy = () => void;
import './scroller'; // on touch devices ScrollTrigger must know the scroll box before any component creates a trigger

// Resolves when the page transition that brought this page in has finished (at once on a first load or without view transitions). A page
// whose intro starts by itself waits for it, or the intro would run under the slide-in of the page.
export function transitionDone(): Promise<unknown> {
  return (window as unknown as { __lrVT?: Promise<unknown> }).__lrVT ?? Promise.resolve();
}

// A page transition does not start moving until the new page is built (the browser holds the old picture until then), so on a click
// through only the sections on the first screen are built before it starts; the rest are built right after it has finished, one by one
// (they are below the screen, so nothing visible changes). Then the scroll triggers are sorted and measured again. On the home page, which
// has the most of them, they are built while the transition moves (it animates only transforms, off the main thread), so that the page is
// complete when it lands and answers the finger at once; elsewhere right after it has finished. Going
// back/forward builds everything at once: that page opens at the section the reader left, which must be built before its picture is taken.
const W = window as unknown as { __lrReady?: Promise<unknown>; __lrMoving?: Promise<unknown> }; // both set in Layout.astro
let navType = 'push';
let swapGen = 0;
type Job = { run: () => void; el: Element };
let later: Job[] = [];
let building = false; // from a swap until the sections it put off are built: a page's own scripts that arrive in that time (its first visit) wait too
let settle: () => void = () => {};
let settled: Promise<void> = Promise.resolve();

// Resolves once the page that came in is complete: the transition is over, the sections put off are built and everything is measured again
// (at once on a first load). Whatever measures the page again by itself (refresh-when-settled.ts) waits for this: a measure in the middle of
// the transition or of the building is a dropped frame, and is done again at the end anyway.
export function pageSettled(): Promise<void> {
  return settled;
}

// A setup that has changed the page's heights asks for the scroll triggers to be measured again through this. While the page is coming in
// (the transition, then the building of the sections it put off) the measure is done once, at the end, instead of in the middle of it.
let refreshWanted = false;
export function requestRefresh(st: { refresh: () => void }) {
  if (building) refreshWanted = true;
  else st.refresh();
}

// The visitor's scroll: a section is built only while nothing scrolls, so that the frames it costs never fall into a moving page.
let lastInput = -Infinity;
const onInput = () => {
  lastInput = performance.now();
};
['scroll', 'wheel', 'touchstart', 'touchmove', 'keydown'].forEach((t) =>
  document.addEventListener(t, onInput, { capture: true, passive: true }),
);
const QUIET_MS = 250; // nothing scrolled for this long: the page stands still
const MAX_WAIT_MS = 2000; // after this the sections are built even under a scroll that never stops
const NEAR = 1.5; // ...and a section is built at once when it comes this many screens close to the view

document.addEventListener('astro:before-preparation', (e) => {
  navType = (e as Event & { navigationType?: string }).navigationType ?? 'push';
});
document.addEventListener('astro:before-swap', () => {
  swapGen++;
  later = [];
  // The picture of the old page has been taken by now, and the old page is about to be thrown away: hidden first, its teardown (unpinning,
  // clearing styles) does not make the browser lay out the whole long page again after every step. On a phone this was ~0.3 s of the wait
  // before a transition from the home page started. (Registered before any component's own teardown, so it runs first.)
  const root = document.getElementById('scroll-root');
  if (root) root.style.display = 'none';
});
document.addEventListener('astro:after-swap', () => {
  const gen = swapGen;
  building = true;
  settled = new Promise<void>((r) => (settle = r));
  const done = async (measured: boolean) => {
    building = false;
    const wanted = refreshWanted && !measured;
    refreshWanted = false;
    if (wanted) {
      const { ScrollTrigger } = await import('gsap/ScrollTrigger');
      if (gen !== swapGen) return;
      ScrollTrigger.refresh();
    }
    settle();
  };
  const frame = () => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));
  // registered before the components' own listeners, so this runs before they queue anything: the flush waits for the transition anyway.
  // On the home page it starts with the movement, but not before the page's own scripts have run (on a first visit they are still being
  // fetched then, and what they set up has to be in the queue): `astro:page-load` says so.
  const start = location.pathname === '/'
    ? Promise.all([W.__lrMoving, new Promise((r) => document.addEventListener('astro:page-load', r, { once: true }))])
    : (W.__lrReady ?? Promise.resolve());
  start
    .catch(() => {})
    .then(() => new Promise((r) => setTimeout(r, 0)))
    .then(async () => {
      if (gen !== swapGen) return;
      if (!later.length) {
        void done(false);
        return;
      }
      const start = performance.now();
      // one section at a time, each in its own task after a frame, so the page never freezes for long; and only while nothing scrolls,
      // unless the section is about to come into view (or the scroll never stops)
      while (later.length) {
        const now = performance.now();
        const near = later[0].el.getBoundingClientRect().top < window.innerHeight * NEAR;
        if (!near && now - lastInput < QUIET_MS && now - start < MAX_WAIT_MS) {
          await new Promise((r) => setTimeout(r, 60));
          if (gen !== swapGen) return;
          continue;
        }
        later.shift()!.run();
        await frame();
        if (gen !== swapGen) return;
      }
      const { ScrollTrigger } = await import('gsap/ScrollTrigger');
      if (gen !== swapGen) return;
      ScrollTrigger.sort();
      ScrollTrigger.refresh();
      void done(true);
    });
});
const belowFirstScreen = (el: Element) => navType !== 'traverse' && el.getBoundingClientRect().top > window.innerHeight;

// `only`: a selector of the element the setup is for; on a page without it the setup is skipped (a swap to another page, e.g. the awards,
// used to run every component of the home page there and throw)
export function mount(init: () => Destroy | void, only?: string) {
  let destroy: Destroy | void;
  const run = () => {
    destroy?.();
    destroy = undefined;
    if (only && !document.querySelector(only)) return;
    destroy = init();
  };
  const stop = () => {
    destroy?.();
    destroy = undefined;
  };
  const first = only && building ? document.querySelector(only) : null;
  if (first && belowFirstScreen(first)) later.push({ run, el: first });
  else run();
  document.addEventListener('astro:before-swap', stop);
  document.addEventListener('astro:after-swap', () => {
    const el = only ? document.querySelector(only) : null;
    if (el && belowFirstScreen(el)) later.push({ run, el });
    else run();
  });
}

// Like mount, for a setup that lives in a heavy module (three.js, ~500 KB): the module is fetched as a separate file, after the page's own
// scripts have run, and the setup starts once it has arrived. If the page is swapped away before that, the setup is not started at all.
// The scroll triggers are sorted and measured again afterwards, since these were created later than the rest of the page's.
export function mountLazy(load: (root: HTMLElement) => Promise<(root: HTMLElement) => Destroy | void>, only: string) {
  mount(() => {
    const root = document.querySelector<HTMLElement>(only);
    if (!root) return;
    let cancelled = false;
    let destroy: Destroy | void;
    load(root).then(async (init) => {
      if (cancelled) return;
      destroy = init(root);
      const { ScrollTrigger } = await import('gsap/ScrollTrigger');
      ScrollTrigger.sort();
      requestRefresh(ScrollTrigger);
    });
    return () => {
      cancelled = true;
      destroy?.();
    };
  }, only);
}
