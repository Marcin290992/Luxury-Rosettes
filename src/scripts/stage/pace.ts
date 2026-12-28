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
  // going back up the move: its own length (seconds), and a point of the timeline above which it goes twice as fast again (an entrance
  // played backwards starts with its soft end, a stretch where nothing seems to happen)
  back?: { minSecs: number; quickAbove: number };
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
 * scroll goes on from there (no stretch where the wheel does nothing). Any new scroll takes over at once. With a wheel or a trackpad it does not
 * wait for the page to stop first: as soon as Lenis's own glide is about to end inside a move and has slowed to the move's tempo, the glide to
 * the end of the move takes over at that speed (waiting, the picture crawled almost to a stop half-way and then started again: it seemed stuck).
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
  // 'paced' = the speed limit above for a wheel or a trackpad; 'finger' = the same limit under a finger (a phone): scrolled slowly the picture
  // follows it exactly, flicked it plays at its own tempo, and lifting the finger inside a move glides the page on to its end
  follow: 'paced' | 'finger' = 'paced',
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
        // back to the start BEFORE forgetting the recorded values: a tween remembers what was on screen when it begins, and that is what it
        // puts back when the page goes up past it. Forgotten further down, it remembered the end state: built in mid-page (a step back to the
        // page), the hero could not be reached again
        tl.time(0, true).invalidate().time(t, true);
      },
    },
  });
  const st = driver.scrollTrigger!;
  const secsOf = (g: Segment, down: boolean) => (!down && g.back ? g.back.minSecs : g.minSecs);
  const rateOf = (g: Segment, down: boolean, at: number) => ((g.to - g.from) / secsOf(g, down)) * (!down && g.back && at > g.back.quickAbove ? 2 : 1); // timeline units per second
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
      next = now + Math.min(gap, rateOf(seg, down, now) * (1 + (pastPx / DIVE_PACE.pastPx) * DIVE_PACE.hurry) * dt);
    } else if (!st.isActive) {
      // the stage is out of sight (the page has left it, or is above it): it catches up fast
      next = now + gap * (1 - Math.exp(-dt / DIVE_PACE.awaySecs));
      if (Math.abs(target - next) < 0.01) next = target;
    } else if (seg) {
      // in a move: its calm tempo, either way; a long way behind (beyond the end of the move), faster, in proportion to how far
      const len = seg.to - seg.from;
      const [lo, hi] = seg.calm ?? [seg.from, seg.to];
      const behind = down ? Math.max(0, target - hi) : Math.max(0, lo - target);
      next = now + Math.sign(gap) * Math.min(Math.abs(gap), rateOf(seg, down, now) * (1 + (behind / len) * DIVE_PACE.hurry) * dt);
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
    const secs = (Math.abs(to - t) / (seg.to - seg.from)) * secsOf(seg, heading > 0); // the move's own tempo, so the picture and the page arrive together
    lenis.scrollTo(yAt(to), { duration: Math.max(0.4, secs), easing: (u: number) => 1 - Math.pow(1 - u, 2) });
  };
  // The wheel (or trackpad): take over from Lenis's glide before it dies half-way through a move. Once per wheel input: a key or the scrollbar
  // (pointerdown) is left to `settle`
  let wheelAt = 0;
  let wheeled = false;
  const onWheel = (e: WheelEvent) => {
    if (e.ctrlKey || !e.deltaY) return;
    wheelAt = performance.now();
    wheeled = true;
    heading = e.deltaY > 0 ? 1 : -1;
  };
  const notWheel = () => (wheeled = false);
  const takeOver = () => {
    const lenis = getLenis();
    if (!wheeled || !lenis || lenis.isTouching || performance.now() - wheelAt < DIVE_PACE.wheelIdleMs) return;
    const y = lenis.animatedScroll;
    if (y <= st.start || y >= st.end) return;
    const t = timeAt(y);
    const r = DIVE_PACE.restWithin;
    const inside = (g: Segment, at: number) => at > g.from + r && at < g.to - r;
    const seg = segments().find((g) => inside(g, t));
    if (!seg || !inside(seg, timeAt(lenis.targetScroll))) return; // at rest, or this glide already leaves the move
    const tempo = (yAt(seg.to) - yAt(seg.from)) / secsOf(seg, heading > 0); // px per second
    const speed = Math.abs(lenis.velocity) * 60;
    if (speed > tempo * 1.2) return; // still fast: later
    wheeled = false;
    const to = heading > 0 ? seg.to : seg.from;
    const dist = Math.abs(yAt(to) - y);
    const secs = Math.max(0.4, (Math.abs(to - t) / (seg.to - seg.from)) * secsOf(seg, heading > 0));
    const p = Math.min(3, Math.max(1.4, (speed * secs) / Math.max(1, dist))); // starts at least at the page's own speed
    lenis.scrollTo(yAt(to), { duration: secs, easing: (u: number) => 1 - Math.pow(1 - u, p) });
  };
  if (follow === 'paced') {
    window.addEventListener('wheel', onWheel, { passive: true });
    window.addEventListener('keydown', notWheel);
    window.addEventListener('pointerdown', notWheel, { passive: true });
    gsap.ticker.add(takeOver);
  }

  const arm = () => {
    window.clearTimeout(idle);
    idle = window.setTimeout(settle, DIVE_PACE.settleIdleMs);
  };
  // A finger (follow 'finger', a phone): when it leaves the screen inside a move, the page does not coast freely (a flick flew through the whole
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
  if (follow === 'finger') window.addEventListener('touchend', onRelease, { passive: true });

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
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('keydown', notWheel);
      window.removeEventListener('pointerdown', notWheel);
      gsap.ticker.remove(takeOver);
      offScroll();
      window.clearTimeout(idle);
      gsap.ticker.remove(tick);
      st.kill();
      driver.kill();
    },
  };
}
