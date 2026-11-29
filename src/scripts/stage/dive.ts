import gsap from 'gsap';
import { getLenis } from '../lenis';
import { getScrollY, setScrollY, onPageScroll } from '../scroller';
import { DIVE } from '../settings';

/**
 * One gesture = one step, for the hero's dive into the eye (the idea of MOBILE-SCROLL.md). From the top of the page to `endY()` (the dive and the
 * entrance of the first step) a swipe, a wheel gesture or a key does not scroll by how hard it was: it plays the whole way on a clock (DIVE.ms),
 * the same on every device. Down plays it forwards to `endY()`; up plays it back to the very top. Scrolling back up out of the next section also
 * ends up here: the moment the page reaches `endY()` on its way up, it is carried back to the top.
 * The scrubbed timeline simply follows the scroll position, so nothing else changes. It starts only after the preloader and the hero's opening;
 * a gesture made earlier is remembered and plays as soon as the hero is ready. A slow drag of the scrollbar still scrubs.
 */
export function initDive(endY: () => number) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return () => {};

  const root = document.documentElement;
  const hero = document.getElementById('hero');
  // the order is: preloader, then the hero's opening (photo settling, letters rising, nav arriving), and only then does a scroll take over
  const waiting = () => root.classList.contains('preloading') || !hero || hero.dataset.opened === undefined;

  let tween: gsap.core.Tween | null = null;
  let lastWheel = 0;
  let swallowing = false; // the tail of a trackpad gesture that started a dive is not a new gesture
  let lastUp = 0; // when the last input towards the top was (a glide that is still on its way up counts as that gesture)
  const proxy = { y: 0 };

  // The page is moved directly, not with lenis.scrollTo on every frame: each of those sends a `scrollend`, and the page router writes the scroll
  // position to the history on it (the browser refuses after 100 writes in 10 s and the dive broke). Lenis is told once, at the end.
  const move = (y: number) => setScrollY(y);
  const go = (to: number) => {
    tween?.kill();
    const lenis = getLenis();
    // a glide Lenis is still playing would pull the page back: cancel it where the page is now.
    // Lenis is not stopped: stopped, it puts overflow: clip on the page and the page can no longer be moved from code. Its input is simply taken before it.
    lenis?.scrollTo(getScrollY(), { immediate: true, force: true });
    proxy.y = getScrollY();
    tween = gsap.to(proxy, {
      y: to,
      duration: DIVE.ms / 1000,
      ease: DIVE.ease,
      onUpdate: () => move(proxy.y),
      onComplete: () => {
        tween = null;
        getLenis()?.scrollTo(proxy.y, { immediate: true, force: true });
      },
    });
  };

  /** A gesture towards `dir` (1 = further down the page). Returns whether the dive took it. */
  const take = (dir: number) => {
    if (waiting()) return false;
    const y = getScrollY();
    const end = endY();
    if (dir > 0 && y < end - 2) return go(end), true;
    if (dir < 0 && y > 2 && y <= end + 4) return go(0), true;
    return false;
  };
  const inside = () => getScrollY() <= endY() + 4;
  // until the opening has played the page stays where it is: a scroll then must not move it
  const holding = () => !tween && waiting() && getScrollY() <= 2;

  // A downward gesture made while the page is still loading is not lost: it is remembered and the dive starts the moment the hero is ready.
  let queued = false;
  let poll = 0;
  const stopPoll = () => {
    queued = false;
    clearInterval(poll);
  };
  const queue = () => {
    if (queued) return;
    queued = true;
    poll = window.setInterval(() => {
      if (tween) return stopPoll();
      if (waiting()) return;
      stopPoll();
      take(1);
    }, 60);
  };

  const onWheel = (e: WheelEvent) => {
    const now = performance.now();
    const fresh = now - lastWheel > 160;
    lastWheel = now;
    if (e.deltaY < 0) lastUp = now;
    if (holding()) {
      if (e.deltaY > 0) queue();
      e.preventDefault();
      e.stopPropagation();
      return;
    }
    if (tween || (swallowing && !fresh)) {
      e.preventDefault();
      e.stopPropagation();
      return;
    }
    swallowing = false;
    // any event of a stream takes it, not only the first of a gesture: a finger that started scrolling while the page was still loading is
    // still scrolling when it is ready (and a trackpad's first events can be tiny)
    if (Math.abs(e.deltaY) < 0.5) return;
    if (take(Math.sign(e.deltaY))) {
      swallowing = true;
      e.preventDefault();
      e.stopPropagation();
    }
  };

  let startY = 0;
  let startT = 0;
  let live = false; // this touch started inside the dive
  let done = false; // and has already been taken
  const onTouchStart = (e: TouchEvent) => {
    live = inside() || !!tween;
    done = false;
    startY = e.touches[0].clientY;
    startT = performance.now();
  };
  const onTouchMove = (e: TouchEvent) => {
    const dy = e.touches[0].clientY - startY;
    if (dy > 0) lastUp = performance.now();
    if (holding()) {
      if (dy < -8) queue();
      if (e.cancelable) e.preventDefault();
      e.stopPropagation();
      return;
    }
    if (!live) return;
    if (!done && !tween) {
      const fast = Math.abs(dy) / Math.max(1, performance.now() - startT) > DIVE.swipeSpeed;
      if (Math.abs(dy) > window.innerHeight * DIVE.swipeFrac || (fast && Math.abs(dy) > 12)) {
        if (take(dy < 0 ? 1 : -1)) done = true;
        else live = false;
      }
    }
    if (live && e.cancelable) {
      e.preventDefault();
      e.stopPropagation();
    }
  };

  const onKey = (e: KeyboardEvent) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const t = e.target as HTMLElement | null;
    if (t && (/^(INPUT|TEXTAREA|SELECT|BUTTON|A)$/.test(t.tagName) || t.isContentEditable)) return;
    const dir = e.key === 'ArrowDown' || e.key === 'PageDown' || (e.key === ' ' && !e.shiftKey) ? 1
      : e.key === 'ArrowUp' || e.key === 'PageUp' || (e.key === ' ' && e.shiftKey) || e.key === 'Home' ? -1 : 0;
    if (!dir) return;
    if (dir < 0) lastUp = performance.now();
    if (holding() && dir > 0) queue();
    if (holding() || tween || take(dir)) e.preventDefault();
  };

  // Scrolling back up out of the next section: the page glides (or is scrubbed) up and reaches the end of the dive. From there on it is carried
  // back to the top, as if the gesture had been made inside the dive. Only while the last input was towards the top (a drag of the scrollbar,
  // a link or a jump is left alone).
  let prev = getScrollY();
  const stopWatching = onPageScroll(() => {
    const y = getScrollY();
    const up = y < prev;
    prev = y;
    if (tween || waiting() || !up) return;
    if (performance.now() - lastUp > 900) return;
    if (y > 2 && y < endY() - 2) take(-1);
  });

  const opt = { capture: true, passive: false } as const;
  window.addEventListener('wheel', onWheel, opt);
  window.addEventListener('touchstart', onTouchStart, { capture: true, passive: true });
  window.addEventListener('touchmove', onTouchMove, opt);
  window.addEventListener('keydown', onKey, opt);
  return () => {
    window.removeEventListener('wheel', onWheel, opt);
    window.removeEventListener('touchstart', onTouchStart, { capture: true } as EventListenerOptions);
    window.removeEventListener('touchmove', onTouchMove, opt);
    window.removeEventListener('keydown', onKey, opt);
    stopWatching();
    stopPoll();
    tween?.kill();
  };
}
