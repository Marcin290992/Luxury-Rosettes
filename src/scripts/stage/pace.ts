import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { DIVE_PACE } from '../settings';
import { getLenis } from '../lenis';
import { getScrollY, onPageScroll } from '../scroller';

gsap.registerPlugin(ScrollTrigger);

/** A stretch of the timeline that plays at a limited tempo (the dive into the eye, a step changing to the next): the whole of it takes at least `minSecs`. */
export type Segment = {
  from: number;
  to: number;
  minSecs: number;
  // the page may be anywhere in here while the move plays at its calm tempo (default: the move itself). Only once the page is beyond it (the
  // next move already wanted, the stage about to be covered) does the move hurry
  calm?: [number, number];
};

/**
 * A scroll-driven timeline whose moves (segments: the dive into the eye, each change of step) have a speed limit, and which never rests in the
 * middle of one.
 *
 * A plain scrub (`scrub: true`) plays the timeline exactly as fast as the page is scrolled: a slow wheel drags a move out, a hard one rushes it
 * through in a fraction of a second, so its tempo was never right. A move played on a clock (one gesture = the whole dive) had the right tempo but
 * took the page over, and the next gestures fought it. Here the timeline follows the scroll, but inside a segment never faster than its `minSecs`:
 * - scrolled slowly, it follows the page exactly;
 * - scrolled hard, it plays at its own calm tempo, the page waiting for it in the pin (nobody sees the scroll position there, only the stage);
 * - scrolling stops, it stops: nothing plays on its own beyond catching up with where the page is.
 * Between the segments (a step at rest, complete) it follows the page. When it is far behind (a long fling, the scrollbar dragged, the stage
 * left behind) it hurries, so it never shows one move while the page is already several further.
 *
 * It never rests half-way through a move: when the page stops inside a segment, the page itself glides on to the end of it (the step complete)
 * or, if it was going up, back to its start, at the segment's tempo. The page moves, not only the picture, so the two always agree and the next
 * scroll goes on from there (no stretch where the wheel does nothing). Any new scroll takes over at once.
 *
 * The ScrollTrigger itself (pin, start, end) is the one the timeline would have had: it drives a proxy (`p`, 0 > 1) and the timeline goes after it.
 */
export function pacedScroll(
  tl: gsap.core.Timeline,
  trigger: ScrollTrigger.Vars,
  segments: () => Segment[],
  // what lies past the end of the trigger: 'covered' = the stage is out of sight there (a laptop: the next section has covered it), so the
  // timeline catches up at once; 'inView' = it is still seen (a phone: the story stands where the hero was), so the move goes on and only hurries,
  // the more the further the page has gone past its end
  pastEnd: 'covered' | 'inView' = 'covered',
  // 'paced' = the speed limit above (a wheel, a trackpad); 'exact' = the timeline sits exactly where the page is, no limit: a finger is direct
  // manipulation, the picture must stay under it (a phone: with the limit the finger moved the page and nothing answered it, it felt dead).
  // Either way a page that stops inside a move glides on to its end
  follow: 'paced' | 'exact' = 'paced',
): { st: ScrollTrigger; kill: () => void } {
  tl.pause();
  const proxy = { p: 0 };
  const driver = gsap.to(proxy, {
    p: 1,
    ease: 'none',
    duration: 1,
    scrollTrigger: {
      ...trigger,
      scrub: true,
      // the timeline holds functions (the spot of the eye, sizes): measured again with the page, rendered again where it stands
      onRefresh: (self) => {
        trigger.onRefresh?.(self);
        if (!trigger.invalidateOnRefresh) return;
        const t = tl.time();
        tl.invalidate();
        tl.time(0, true).time(t, true);
      },
    },
  });
  const st = driver.scrollTrigger!;
  const rateOf = (g: Segment) => (g.to - g.from) / g.minSecs; // timeline units per second
  // the segment the timeline is in, going down (`down`) or up: its ends count as inside it in the way it is left. With a tolerance: GSAP gives a
  // time back a hair off the one it was set to, and a timeline set on the end of a move then never counted as in it (it stuck there, going up)
  const EPS = 1e-6;
  const segmentAt = (segs: Segment[], t: number, down: boolean) =>
    segs.find((g) => (down ? t >= g.from - EPS && t < g.to - EPS : t > g.from + EPS && t <= g.to + EPS));

  // the page may already be further down (a refresh, a way back to this point): on the first frame the timeline is put where the page is, it
  // does not play its way there
  let first = true;

  const tick = (_time: number, deltaMs: number) => {
    const dt = Math.min(deltaMs, 100) / 1000; // a tab that slept does not make a jump
    const total = tl.duration();
    const target = st.progress * total;
    if (first) {
      first = false;
      tl.time(target, true);
      return;
    }
    if (follow === 'exact') {
      if (Math.abs(target - tl.time()) > 1e-4) tl.time(target);
      return;
    }
    const now = tl.time();
    const gap = target - now;
    if (Math.abs(gap) < 1e-4) return;
    const down = gap > 0;
    const segs = segments();
    const seg = segmentAt(segs, now, down);
    let next: number;
    const pastPx = st.scroll() - st.end;
    if (pastEnd === 'inView' && pastPx > 0 && seg && down) {
      // past the end, the move still in view: its tempo, faster for every DIVE_PACE.pastPx the page has gone on
      next = now + Math.min(gap, rateOf(seg) * (1 + (pastPx / DIVE_PACE.pastPx) * DIVE_PACE.hurry) * dt);
    } else if (!st.isActive) {
      // the stage is out of sight (the page has left it, or is above it): it catches up fast
      next = now + gap * (1 - Math.exp(-dt / DIVE_PACE.awaySecs));
      if (Math.abs(target - next) < 0.01) next = target;
    } else if (seg) {
      // in a move: its calm tempo, either way; a long way behind (beyond the end of the move), faster, in proportion to how far
      const len = seg.to - seg.from;
      const [lo, hi] = seg.calm ?? [seg.from, seg.to];
      const behind = down ? Math.max(0, target - hi) : Math.max(0, lo - target);
      next = now + Math.sign(gap) * Math.min(Math.abs(gap), rateOf(seg) * (1 + (behind / len) * DIVE_PACE.hurry) * dt);
    } else {
      // at rest between two moves: exactly with the page, unless it is catching up (then softly, never a jump); the next move is entered at
      // its own tempo, so this stops at its edge
      next = Math.abs(gap) < DIVE_PACE.exactWithin ? target : now + gap * (1 - Math.exp(-dt / DIVE_PACE.catchUpSecs));
      const edges = down ? segs.map((g) => g.from).filter((e) => e >= now) : segs.map((g) => g.to).filter((e) => e <= now);
      if (edges.length) next = down ? Math.min(next, Math.min(...edges)) : Math.max(next, Math.max(...edges));
    }
    tl.time(next);
  };
  gsap.ticker.add(tick);

  // ---- never at rest half-way through a move ----
  let heading = 1; // the way the page was last going (1 = down)
  let lastY = getScrollY();
  let idle = 0;
  const timeAt = (y: number) => ((y - st.start) / (st.end - st.start)) * tl.duration();
  const yAt = (t: number) => st.start + (t / tl.duration()) * (st.end - st.start);
  const settle = () => {
    const lenis = getLenis();
    if (!lenis) return;
    // a finger is down, or the page is still moving: later (not until Lenis's glide is over: its last ~0.5 s barely move, and the picture stood
    // still half-way through that long)
    if (lenis.isTouching || Math.abs(lenis.velocity) > DIVE_PACE.stillPxPerFrame) return arm();
    const t = timeAt(getScrollY());
    const r = DIVE_PACE.restWithin;
    const seg = segments().find((g) => t > g.from + r && t < g.to - r);
    if (!seg) return; // at rest: the top, or a step complete
    const to = heading > 0 ? seg.to : seg.from;
    const secs = (Math.abs(to - t) / (seg.to - seg.from)) * seg.minSecs; // the move's own tempo, so the picture and the page arrive together
    lenis.scrollTo(yAt(to), { duration: Math.max(0.4, secs), easing: (u: number) => 1 - Math.pow(1 - u, 2) });
  };
  const arm = () => {
    window.clearTimeout(idle);
    idle = window.setTimeout(settle, DIVE_PACE.settleIdleMs);
  };
  // A finger (follow 'exact', a phone): when it leaves the screen inside a move, the page does not coast freely (a flick flew through the whole
  // dive in half a second) but goes in ONE glide to the end of the move the way it was going (or back to its start), at the move's tempo,
  // starting at the page's own speed so nothing brakes under the finger. (Registered after lenis.ts's own touchend, so this glide replaces its
  // coasting; before the story's, which then sees the page heading for the end of this pin and leaves it alone.)
  const onRelease = () => {
    const lenis = getLenis();
    if (!lenis) return;
    const y = lenis.animatedScroll;
    if (y <= st.start + 1 || y >= st.end - 1) return;
    const t = timeAt(y);
    const seg = segments().find((g) => t > g.from && t < g.to);
    if (!seg) return;
    const way = lenis.targetScroll - y; // where lenis.ts's coasting was taking it
    const dir = Math.abs(way) > 2 ? Math.sign(way) : heading;
    const to = dir > 0 ? seg.to : seg.from;
    const dist = Math.abs(yAt(to) - y);
    const secs = Math.max(0.4, (Math.abs(to - t) / (seg.to - seg.from)) * seg.minSecs);
    const v0 = Math.abs(lenis.velocity) * 60; // px per second
    const p = Math.min(4, Math.max(1.2, (v0 * secs) / Math.max(1, dist)));
    lenis.scrollTo(yAt(to), { duration: secs, easing: (u: number) => 1 - Math.pow(1 - u, p) });
  };
  if (follow === 'exact') window.addEventListener('touchend', onRelease, { passive: true });

  const offScroll = onPageScroll(() => {
    const y = getScrollY();
    if (Math.abs(y - lastY) > 0.5) heading = y > lastY ? 1 : -1;
    lastY = y;
    if (y > st.start && y < st.end) arm();
  });

  return {
    st,
    kill: () => {
      window.removeEventListener('touchend', onRelease);
      offScroll();
      window.clearTimeout(idle);
      gsap.ticker.remove(tick);
      st.kill();
      driver.kill();
    },
  };
}
