import Lenis from 'lenis';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SMOOTH_WHEEL, SMOOTH_TOUCH, SMOOTH_TOUCH_COAST_MAX, SMOOTH_TOUCH_COAST_TAU, SMOOTH_TOUCH_GAIN, SMOOTH_TOUCH_GAIN_AFTER_EXPAND, MAC_WHEEL_LIMIT } from './settings';
import { scrollBox } from './scroller';
import { dbg } from './debug-log';

let lenis: Lenis | undefined;
let tick: ((time: number) => void) | undefined;
let removeTouchEnd: (() => void) | undefined;

export function getLenis() {
  return lenis;
}

// Smooth scroll is driven by GSAP's ticker so ScrollTrigger pins/scrubs stay in sync.
export function initLenis() {
  if (lenis || typeof window === 'undefined') return lenis;

  gsap.registerPlugin(ScrollTrigger);
  // the mobile address bar sliding in or out changes only the window's height: that must not re-measure every pin and scrub
  ScrollTrigger.config({ ignoreMobileResize: true });

  // on touch devices the page scrolls inside #scroll-root (scripts/scroller.ts): Lenis smooths that box instead of the window
  const box = scrollBox();

  // To compare on a real phone: open any page with ?native=1 and the finger scrolls the page natively (the phone's own momentum, Lenis does not take the
  // touch over); ?native=0 puts the smooth finger back. The choice is kept for the session.
  let native = false;
  try {
    const q = new URLSearchParams(location.search).get('native');
    if (q === '1') sessionStorage.setItem('lr-native', '1');
    if (q === '0') sessionStorage.removeItem('lr-native');
    native = sessionStorage.getItem('lr-native') === '1';
  } catch {
    /* no storage: the default */
  }

  // the Mac's speed limit (MAC_WHEEL_LIMIT): an allowance that refills with time and is spent by the wheel, in either direction
  const mac = !box && /Mac/.test(navigator.platform);
  let allowance = MAC_WHEEL_LIMIT.burst;
  let wheelAt = 0;
  const limitWheel = (data: { deltaY: number; event: Event }) => {
    if (!mac || data.event.type !== 'wheel' || (data.event as WheelEvent).ctrlKey || !data.deltaY) return;
    const now = performance.now();
    allowance = Math.min(MAC_WHEEL_LIMIT.burst, allowance + ((now - wheelAt) / 1000) * MAC_WHEEL_LIMIT.perSecond);
    wheelAt = now;
    // (never exactly 0: Lenis would leave such an event to the browser, which would scroll the page itself)
    const taken = Math.max(0.1, Math.min(Math.abs(data.deltaY), allowance));
    allowance -= taken;
    data.deltaY = Math.sign(data.deltaY) * taken;
  };

  lenis = new Lenis({
    ...SMOOTH_WHEEL,
    ...SMOOTH_TOUCH,
    ...(native ? { syncTouch: false } : {}),
    ...(box ? { wrapper: box, content: box } : {}),
    smoothWheel: true,
    // a scene that holds the screen and takes the finger itself (the cats of Our Cats) marks the box: the finger is then not ours
    virtualScroll: (data) => {
      limitWheel(data);
      return !box || box.dataset.held === undefined;
    },
    autoRaf: false,
    stopInertiaOnNavigate: true,
  });
  lenis.on('scroll', ScrollTrigger.update);
  // The coasting after the finger leaves is our own (Lenis's grows as a power of the speed: a medium flick stopped dead, a hard one flew through sections).
  // The release speed is measured here from the last touch moves; the page glides on at that speed, slowing down exponentially (SMOOTH_TOUCH_COAST_TAU), softly capped (tanh).
  const expand = document.querySelector<HTMLElement>('[data-scroll-expand]');
  const gainFor = (speed: number) => {
    const progress = expand && window.innerWidth < 1024
      ? Math.min(1, Math.max(0, 1 - expand.getBoundingClientRect().top / window.innerHeight))
      : 0;
    const base = SMOOTH_TOUCH_GAIN.base + (Math.max(SMOOTH_TOUCH_GAIN.base, SMOOTH_TOUCH_GAIN_AFTER_EXPAND) - SMOOTH_TOUCH_GAIN.base) * progress;
    return Math.min(SMOOTH_TOUCH_GAIN.max, base + SMOOTH_TOUCH_GAIN.slope * speed);
  };
  // Lenis's VirtualScroll keeps its own copy of the multiplier.
  const touchOptions = (lenis as unknown as { virtualScroll: { options: { touchMultiplier: number } } }).virtualScroll.options;
  const touchTarget = box ?? window;
  let trail: Array<[number, number]> = []; // [time ms, finger y]
  const onTouchMove = (e: Event) => {
    const t = (e as TouchEvent).touches[0];
    if (!t) return;
    const now = performance.now();
    trail.push([now, t.clientY]);
    while (trail.length > 2 && now - trail[0][0] > 100) trail.shift();
    // the gain follows the finger's speed over its last ~60 ms (Lenis reads it for the next move)
    if (lenis && !native) {
      const a = trail.find((r) => now - r[0] <= 60) ?? trail[0];
      const dtv = now - a[0];
      const speed = dtv > 4 ? Math.abs(t.clientY - a[1]) / dtv : 0;
      touchOptions.touchMultiplier = gainFor(speed);
    }
  };
  const onTouchStart = () => {
    trail = [];
    if (!native) touchOptions.touchMultiplier = gainFor(0);
  };
  const onTouchEnd = () => {
    const l = lenis;
    const last = trail[trail.length - 1];
    const first = trail[0];
    trail = [];
    // (a page that is held still - a menu or a window is open - does not coast: the scrollTo below is forced and would move it anyway)
    if (!l || l.isStopped || native || box?.dataset.held !== undefined || !SMOOTH_TOUCH_COAST_MAX || !last || !first) return;
    const dt = last[0] - first[0];
    // the finger had already stopped (or there is too little to measure): no coasting
    const v = dt > 8 && performance.now() - last[0] < 80 ? (first[1] - last[1]) / dt : 0; // px/ms, positive = the page goes down
    // the page's own speed at this moment (px/ms): the finger's, times the gain it was moving the page with
    const vPage = v * gainFor(Math.abs(v));
    // exponential slowing: position approaches its target as 1 - exp(-t / TAU), starting at exactly vPage (distance = vPage x TAU); Lenis's lerp is 1 / (60 x TAU)
    const coast = SMOOTH_TOUCH_COAST_MAX * Math.tanh((vPage * SMOOTH_TOUCH_COAST_TAU) / SMOOTH_TOUCH_COAST_MAX);
    l.scrollTo(l.animatedScroll + coast, { lerp: 1 / (60 * (SMOOTH_TOUCH_COAST_TAU / 1000)), force: true, programmatic: false });
  };
  touchTarget.addEventListener('touchstart', onTouchStart, { passive: true });
  touchTarget.addEventListener('touchmove', onTouchMove, { passive: true });
  touchTarget.addEventListener('touchend', onTouchEnd, { passive: true });
  removeTouchEnd = () => {
    touchTarget.removeEventListener('touchstart', onTouchStart);
    touchTarget.removeEventListener('touchmove', onTouchMove);
    touchTarget.removeEventListener('touchend', onTouchEnd);
  };
  // ?debug=1: a page that jumps by itself. Every big step of Lenis's own position is logged with what drives it (smooth = its inertia or a scrollTo, native = the box
  // was moved from outside, e.g. by a dive) and whether a finger is on the screen.
  let loggedY = 0;
  lenis.on('scroll', (l) => {
    const y = l.animatedScroll;
    if (Math.abs(y - loggedY) > 120) dbg(`lenis ${Math.round(loggedY)}>${Math.round(y)} v=${Math.round(l.velocity)} ${String(l.isScrolling)} finger=${l.isTouching}`);
    loggedY = y;
  });
  // On a phone Lenis smooths the scroll box itself (wrapper and content are the same fixed box), so nothing tells it when the page inside grows: the page
  // is built after the page transition (the spiral, the stacks, the images), and Lenis kept the first, shorter height as its limit: the finger stopped at
  // the old end of the page and the scenes were left half drawn. So the box's height is watched and Lenis measures again when it changes.
  let seenHeight = box ? box.scrollHeight : 0;
  tick = (time) => {
    if (box && box.scrollHeight !== seenHeight) {
      seenHeight = box.scrollHeight;
      lenis?.resize();
    }
    lenis?.raf(time * 1000);
  };
  gsap.ticker.add(tick);
  gsap.ticker.lagSmoothing(0);

  return lenis;
}

/** Stops the smooth scroll and its ticker (the page is being swapped out). */
export function destroyLenis() {
  if (tick) gsap.ticker.remove(tick);
  removeTouchEnd?.();
  removeTouchEnd = undefined;
  lenis?.destroy();
  lenis = undefined;
  tick = undefined;
}

