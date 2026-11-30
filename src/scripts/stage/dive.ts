import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { getLenis } from '../lenis';
import { getScrollY, setScrollY, onPageScroll, innerScroll } from '../scroller';
import { DIVE } from '../settings';
import { dbg } from '../debug-log';

/**
 * One gesture = one step, for the hero's dive into the eye (the idea of MOBILE-SCROLL.md). From the top of the page to `endY()` (the dive and the
 * entrance of the first step) a swipe, a wheel gesture or a key does not scroll by how hard it was: it plays the whole way on a clock (DIVE.ms),
 * the same on every device. Down plays it forwards to `endY()`; up plays it back to the very top. Scrolling back up out of the next section also
 * ends up here: the moment the page reaches `endY()` on its way up, it is carried back to the top.
 * The scrubbed timeline simply follows the scroll position, so nothing else changes. It starts after the preloader, and then at once. A slow drag of the scrollbar still scrubs.
 */
/** A dive is playing right now (the page is being carried by it, not by the finger). */
let diveRunning = false;
export const isDiving = () => diveRunning;

export function initDive(stops: () => number[], afterLanding?: () => void) {
  const lastStop = () => { const l = stops(); return l[l.length - 1]; };
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return () => {};

  const root = document.documentElement;
  // only the preloader holds a scroll back (the page is locked under it anyway); the hero's opening does not: a scroll plays the dive at once, whenever it is made
  const waiting = () => root.classList.contains('preloading');

  let tween: gsap.core.Tween | null = null;
  let pending = false; // a swipe made while the dive is still playing is not lost: when it lands, `afterLanding` (the next step) runs once
  let lastWheel = 0;
  let swallowing = false; // the tail of a trackpad gesture that started a dive is not a new gesture
  let lastUp = 0; // when the last input towards the top was (a glide that is still on its way up counts as that gesture)
  const proxy = { y: 0 };
  let target = 0; // where the dive that is playing is going
  // the dive's last part is a long, slow tail: the picture looks landed while the clock still runs. A gesture made then is a NEW one (the next step), not a speed-up
  const late = () => !!tween && tween.progress() > DIVE.chainAt;
  let endedAt = 0; // when the last dive landed
  let heading = 0; // the way the dive that is playing goes (1 = down); a gesture the other way turns it round at once, it does not have to wait for the end
  // The scrubbed timelines trail the scroll position by their `scrub` smoothing (0.7 s on a phone). While the dive plays on its own clock that trail
  // is a plain delay between the gesture and the picture, so the smoothing is taken off for the dive and put back when it ends.
  type Scrub = ScrollTrigger & { scrubDuration: (v: number | boolean) => void }; // in GSAP, missing from its typings
  const smoothing = new Map<Scrub, number>();
  const instant = (on: boolean) => {
    if (on) {
      ScrollTrigger.getAll().forEach((st) => {
        const s = st.vars.scrub;
        if (typeof s === 'number' && s > 0 && !smoothing.has(st as Scrub)) smoothing.set(st as Scrub, s);
      });
      smoothing.forEach((_, st) => st.scrubDuration(true)); // true = follows the position with no smoothing
    } else {
      smoothing.forEach((s, st) => st.scrubDuration(s));
      smoothing.clear();
    }
  };

  // The page is moved directly, not with lenis.scrollTo on every frame: each of those sends a `scrollend`, and the page router writes the scroll
  // position to the history on it (the browser refuses after 100 writes in 10 s and the dive broke). Lenis is told once, at the end.
  const move = (y: number) => setScrollY(y);
  const go = (to: number) => {
    tween?.kill();
    diveRunning = true;
    pending = false;
    const lenis = getLenis();
    // a glide Lenis is still playing would pull the page back: cancel it where the page is now.
    // Lenis is not stopped: stopped, it puts overflow: clip on the page and the page can no longer be moved from code. Its input is simply taken before it.
    lenis?.scrollTo(getScrollY(), { immediate: true, force: true });
    proxy.y = getScrollY();
    heading = to > proxy.y ? 1 : -1;
    target = to;
    instant(true);
    // the whole dive (the first segment, from the top to the first stop after it) takes DIVE.ms; each further step between two stops DIVE.stepMs
    dbg(`dive go ${Math.round(getScrollY())}>${Math.round(to)} stops=${stops().map(Math.round).join('/')}`);
    const first = stops()[1] ?? Infinity;
    const inFirst = Math.max(proxy.y, to) <= first + 2;
    const back = to < proxy.y && !inFirst;
    // a step played backwards starts slowly (the photos' arrival eases run in reverse), so it is a little shorter and starts at once: it looks as quick as the way forward
    let ms = inFirst ? (innerScroll() ? DIVE.phoneMs : DIVE.ms) : DIVE.stepMs * (back ? DIVE.backShare : 1);
    // a short move (settling on a stop the page has just passed) must not take a whole step's time: it is shorter in proportion
    const all = stops();
    const avg = (all[all.length - 1] - all[0]) / Math.max(1, all.length - 1);
    const len = Math.abs(to - proxy.y);
    if (avg > 0 && len < avg * 0.6) ms *= Math.max(0.25, len / (avg * 0.6));
    tween = gsap.to(proxy, {
      y: to,
      duration: ms / 1000,
      ease: back ? 'sine.out' : DIVE.ease,
      onUpdate: () => {
        move(proxy.y);
        ScrollTrigger.update(); // the timelines read the new position now, not on the browser's next scroll event (a frame later)
      },
      onComplete: () => {
        tween = null;
        diveRunning = false;
        endedAt = performance.now();
        swallowing = false; // the wheel is the page's again the moment the dive ends, not after a pause in the gesture
        instant(false);
        getLenis()?.scrollTo(proxy.y, { immediate: true, force: true });
        if (pending && heading > 0 && afterLanding) afterLanding();
        pending = false;
      },
    });
  };

  // The tempo is the user's: the dive plays at a calm pace of its own (DIVE.ms), and scrolling the same way WHILE it plays speeds it up by how
  // hard / fast the scroll is (k = 0..1), up to DIVE.hurry times. When the input stops, the pace eases back to the calm one (never a stop, never
  // a lock). A gentle scroll leaves it calm; a hard flick makes it quick.
  let lastPush = 0;
  const push = (k: number) => {
    if (!tween) return;
    lastPush = performance.now();
    const want = 1 + Math.min(1, Math.max(0, k)) * (DIVE.hurry - 1);
    if (want > tween.timeScale()) tween.timeScale(want);
  };
  const settle = () => {
    if (!tween || performance.now() - lastPush < 140) return;
    const ts = tween.timeScale();
    if (ts > 1) tween.timeScale(Math.max(1, 1 + (ts - 1) * 0.94));
  };
  gsap.ticker.add(settle);

  /** A gesture towards `dir` (1 = further down the page). Returns whether the dive took it. */
  const take = (dir: number) => {
    if (waiting()) return false;
    const y = tween && dir === heading && late() ? target : getScrollY(); // a late gesture the same way carries on from where the dive is going
    const list = stops();
    const end = list[list.length - 1];
    // a gesture goes to the next stop the way it points (the dive's end, then each step of the story); past the last stop the page is free
    if (dir > 0 && y < end - 2) {
      const next = list.find((v) => v > y + 2);
      return next === undefined ? false : (go(next), true);
    }
    if (dir < 0 && y > 2 && y <= end + 4) {
      const prev = [...list].reverse().find((v) => v < y - 2);
      return prev === undefined ? false : (go(prev), true);
    }
    return false;
  };
  const inside = () => getScrollY() <= lastStop() + 4;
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
      if (tween && Math.abs(e.deltaY) >= 0.5) {
        if (Math.sign(e.deltaY) !== heading) {
          if (fresh) take(Math.sign(e.deltaY));
        } else if (late() && fresh) take(heading);
        else push(Math.abs(e.deltaY) / 100);
      }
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
  let moveY = 0; // the finger's last place and time: its speed sets the dive's pace
  let moveT = 0;
  let live = false; // this touch started inside the dive
  let done = false; // and has already been taken
  let duringDive = false;
  let queuedThisTouch = false; // this finger has already asked for the next step (once per swipe, however long the finger moves)
  let touching = false; // a finger is on the screen
  let swallow = false; // the dive took over while this finger was still moving (a glide out of the next section): the rest of the touch is not the page's
  const onTouchStart = (e: TouchEvent) => {
    touching = true;
    swallow = false;
    live = inside() || !!tween;
    queuedThisTouch = false;
    duringDive = !!tween; // this finger came down while a dive was already playing: a NEW swipe, not the one that started it
    done = false;
    startY = moveY = e.touches[0].clientY;
    moveT = performance.now();
  };
  const onTouchMove = (e: TouchEvent) => {
    // The dive has ended while this finger is still down. The browser has already given up scrolling for this touch (its first moves were
    // cancelled), so the page cannot follow the finger any more: what the finger does from here is a NEW gesture of ours. It starts from where the
    // finger is now, and the next move of the same kind plays the next step at once (no lifting the finger and touching again).
    if (!tween && (done || swallow)) {
      done = swallow = false;
      live = inside();
      startY = moveY = e.touches[0].clientY;
      moveT = performance.now();
      if (live && e.cancelable) e.preventDefault();
      return;
    }
    const dy = e.touches[0].clientY - startY;
    const nowT = performance.now();
    const speed = nowT > moveT ? Math.abs(e.touches[0].clientY - moveY) / (nowT - moveT) : 0;
    moveY = e.touches[0].clientY;
    moveT = nowT;
    if (dy > 0) lastUp = performance.now();
    if (swallow) {
      // Lenis would keep following the finger and pull the page against the dive
      if (e.cancelable) e.preventDefault();
      e.stopPropagation();
      return;
    }
    if (holding()) {
      if (dy < -8) queue();
      if (e.cancelable) e.preventDefault();
      e.stopPropagation();
      return;
    }
    if (!live) return;
    if (!done && (!tween || (dy < 0 ? 1 : -1) === -heading || late())) {
      if (Math.abs(dy) > DIVE.swipePx) {
        if (take(dy < 0 ? 1 : -1)) done = true;
        else {
          live = false;
          // The dive's last part is a slow tail: the picture has landed, but the clock still runs, and there is no further stop in the dive. A NEW swipe made then
          // is the story's next step: it goes at once (it used to be lost, so the second swipe was the first one that worked).
          if (tween && duringDive && dy < 0 && afterLanding && late() && !queuedThisTouch) {
            queuedThisTouch = true;
            pending = false;
            afterLanding();
            done = true;
          }
        }
      }
    } else if (tween && (dy < 0 ? 1 : -1) === heading && Math.abs(dy) > DIVE.swipePx) {
      push(speed / 1.5); // the finger's speed (px/ms) sets the pace
      if (afterLanding && duringDive && !queuedThisTouch) {
        pending = true;
        queuedThisTouch = true;
      }
    }
    if (live && e.cancelable) {
      e.preventDefault();
      e.stopPropagation();
    }
  };

  const onTouchEnd = () => {
    touching = false;
    // On a phone Lenis drives the finger (syncTouch), not the browser. A touch the dive took over was never fed to Lenis, but Lenis still got its start and
    // its end, so it can fling the page with a stale speed (a page that "goes crazy" after a swipe). Its inertia is cancelled where the page is now;
    // the dive carries on.
    if (swallow || live) getLenis()?.scrollTo(getScrollY(), { immediate: true, force: true });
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
    if (tween && dir === -heading) take(dir);
    else if (late() && e.repeat === false) take(dir);
    else if (tween && e.repeat === false) push(1);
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
    if (performance.now() - lastUp > 2500) return; // a flick's glide can last well over a second after the finger left
    // The page has to be really on its way back, not a few px off the stop it has just landed on (Lenis settling, a finger's drift): at the
    // last step that 5 px threw the page back a whole step. Right after a landing the watcher also sleeps.
    if (performance.now() - endedAt < 700) return;
    if (y > 2 && y < lastStop() - 40) dbg(`dive up-watch y=${Math.round(y)} touching=${touching}`);
    if (y > 2 && y < lastStop() - 40) {
      const list = stops();
      if (list.length > 2) {
        // coming back from below through the steps (phones): the page first LANDS on the step it has just passed (the last one); the next gesture goes back a step
        const to = list.find((v) => v >= y);
        if (to !== undefined && to - y > 2) {
          go(to);
          if (touching) swallow = true;
        }
      } else if (take(-1) && touching) swallow = true; // the laptop's single dive: carried back to the top
    }
  });

  const opt = { capture: true, passive: false } as const;
  window.addEventListener('wheel', onWheel, opt);
  window.addEventListener('touchstart', onTouchStart, { capture: true, passive: true });
  window.addEventListener('touchmove', onTouchMove, opt);
  window.addEventListener('touchend', onTouchEnd, { passive: true });
  window.addEventListener('touchcancel', onTouchEnd, { passive: true });
  window.addEventListener('keydown', onKey, opt);
  return () => {
    window.removeEventListener('wheel', onWheel, opt);
    window.removeEventListener('touchstart', onTouchStart, { capture: true } as EventListenerOptions);
    window.removeEventListener('touchmove', onTouchMove, opt);
    window.removeEventListener('touchend', onTouchEnd);
    window.removeEventListener('touchcancel', onTouchEnd);
    window.removeEventListener('keydown', onKey, opt);
    stopWatching();
    gsap.ticker.remove(settle);
    stopPoll();
    tween?.kill();
    diveRunning = false;
    instant(false);
  };
}
