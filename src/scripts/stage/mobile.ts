import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { bigShapes, smallShapes } from './shapes';
import { splitWords } from './text';
import { stickIn, unstick } from './sticky';
import { readEye, originOf } from './eye';
import { getLenis } from '../lenis';
import { getScrollY, onPageScroll } from '../scroller';
import { pacedScroll } from './pace';
import {
  ZOOM, WASH, WASH_END, INTRO, STAGE_PHONE as S, STEP_PHONE as STEP, MEDIA, CLIP, WORD_HIDDEN, RISE, ZOOM_IN, LAYER_ZOOM_IN, LEAVE,
  SHAPE_EASE, INSTANT, EYE_FALLBACK, DIVE_PACE,
} from '../settings';

gsap.registerPlugin(ScrollTrigger);

/**
 * Phones and tablets: the hero is pinned (CSS sticky) with the story's entrance, then the story's three steps.
 *
 * The story's pinned layout is made for wide screens, so below 1024px (below 1200px on an upright tablet) only the HERO is pinned: its whole sequence stays
 * (the dive into the eye, the cream wash, the opening text leaving) and then hands over to the story in a portrait layout.
 * The wash ends on the page colour, so the hand-over has no seam.
 */
export function initMobile() {
  const small = gsap.matchMedia();
  small.add(MEDIA.stagePhone, () => {
    const hero = document.getElementById('hero')!;
    const heroImg = hero.querySelector<HTMLElement>('.hero-img')!;
    const fade = hero.querySelector<HTMLElement>('.hero-fade')!;
    const storyEl = document.getElementById('story')!;
    // One pin for the dive AND the story's entrance. The story is pinned in the very same place from the start (hidden under
    // the zoom), so it never travels in from below: the cream wash completes, then its content arrives where it stands.
    const enterAt = INTRO; // as on a laptop: step 01 starts arriving just before the cream has covered the eye (overlap, no empty cream screen)
    const total = enterAt + S.entranceLength;
    const screens = 1 + S.pinScreens;
    const heroBox = stickIn(hero, screens);
    const eye = () => readEye(heroImg, EYE_FALLBACK.phone);
    const origin = () => originOf(eye());
    // the eye should end up filling most of the short side of the screen (a laptop zooms further; a phone needs less)
    const scale = () => {
      const w = eye().w || window.innerWidth * S.eyeFallbackWidth;
      return Math.min(S.scaleMax, Math.max(S.scaleMin, (S.eyeFill * Math.min(window.innerWidth, window.innerHeight)) / w));
    };

    const tl = gsap.timeline({ defaults: { immediateRender: false }, paused: true });
    tl.fromTo(
      heroImg,
      { scale: 1, xPercent: 0, yPercent: 0, transformOrigin: origin },
      { scale, xPercent: () => 50 - eye().ox, yPercent: () => 50 - eye().oy, transformOrigin: origin, duration: ZOOM, ease: 'power3.inOut' },
      0,
    )
      .fromTo(fade, { opacity: 0 }, { opacity: 1, duration: WASH_END - WASH, ease: 'sine.inOut' }, WASH)
      .fromTo('.hero-content', { autoAlpha: 1, y: 0 }, { autoAlpha: 0, y: -RISE.leave, ...LEAVE }, 0);
    tl.set({}, {}, total); // the dive takes the first part of the pin; the entrance of the story the rest

    // the dive follows the finger, but no faster than DIVE_PACE.touchSecs, and never rests half-way (see pace.ts); here the whole timeline is the opening
    const paced = pacedScroll(
      tl,
      { trigger: heroBox, start: 'top top', end: () => `+=${heroBox.offsetHeight - hero.offsetHeight}`, invalidateOnRefresh: true },
      () => [{ from: 0, to: tl.duration(), minSecs: DIVE_PACE.touchSecs }],
      'inView', // past this pin the story stands where the hero was: the dive is still seen
      'finger', // a slow swipe: the picture stays with the finger; a flick: it plays at its own tempo; stopped half-way, it glides on (or back up)
    );

    // the story is pinned in the same place and starts when this pin ends (created in page order; line widths do not
    // matter here, so no waiting for fonts)
    const storyCleanup = buildStoryMobile(storyEl, tl, () => paced.st.end, enterAt, screens);
    document.fonts.ready.then(() => ScrollTrigger.refresh());

    return () => {
      storyCleanup();
      unstick(hero, heroBox);
      paced.kill();
      tl.kill();
      gsap.set([heroImg, fade, hero.querySelector('.hero-content')], { clearProps: 'all' });
    };
  });
  return () => small.revert();
}

// ---- the story on tablets and phones (MEDIA.stagePhone) ----------------------------------------------------
// Same three steps as on a laptop, in a portrait layout: two photos on top (in the same morphing shapes; they trade
// sides at every step), the words below, the progress line at the bottom. It is pinned right after the dive into the
// eye; step 01 is already in place while the story rises over the cream, so there is never an empty page.
function buildStoryMobile(story: HTMLElement, heroTl: gsap.core.Timeline, heroEnd: () => number, enterAt: number, overlap: number) {
  story.dataset.mobile = '';
  // The box starts where the hero's box starts (negative margin = the hero's height) and reaches to the end of the story,
  // so the sticky story is stuck in place for the whole time and is simply revealed after the dive.
  const storyBox = stickIn(story, overlap + S.storyScreens);
  storyBox.style.marginTop = `calc(-100lvh * ${overlap})`;
  storyBox.style.zIndex = String(S.storyZ);
  const q = <T extends HTMLElement>(sel: string) => gsap.utils.toArray<T>(sel, story);
  const steps = q('.step');
  const bigLayers = q('.big .layer');
  const smallLayers = q('.small .layer');
  const nums = q('.num');
  const bigShape = story.querySelector<HTMLElement>('.big')!;
  const smallShape = story.querySelector<HTMLElement>('.small')!;
  const bigPath = [story.querySelector('#clipBig path')!, story.querySelector('.big-ring path')!];
  const smallPath = [story.querySelector('#clipSmall path')!, story.querySelector('.small-ring path')!];
  const words = steps.map((s) => splitWords(s.querySelector<HTMLElement>('.heading')!));
  const extras = steps.map((s) => gsap.utils.toArray<HTMLElement>('.eyebrow, .cta', s));
  const last = steps.length - 1;

  // Sizes and vertical positions of the photos are plain CSS (a column in svh units, Story.astro: they do NOT change when the mobile address
  // bar slides away, so nothing can jump at the first swipe). The only thing that moves is `left`, which depends
  // on the width alone.
  const lefts = (shares: number[]) => shares.map((l) => ({ left: () => l * window.innerWidth }));
  const LAYOUT = { big: lefts(S.left.big), small: lefts(S.left.small) };
  const place = () => {
    gsap.set(bigShape, LAYOUT.big[0]);
    gsap.set(smallShape, LAYOUT.small[0]);
  };
  const onRefreshInit = () => {
    if ('mobile' in story.dataset) place();
  };
  ScrollTrigger.addEventListener('refreshInit', onRefreshInit);

  // the story waits, invisible, under the dive; step 01 is built up in the hero's timeline (below), in place
  const progressEl = story.querySelector<HTMLElement>('.progress')!;
  const firstImgs = [bigLayers[0], smallLayers[0]].map((l) => l.querySelector('img')!);
  bigPath.forEach((path) => path.setAttribute('d', bigShapes[0]));
  smallPath.forEach((path) => path.setAttribute('d', smallShapes[0]));
  place();
  gsap.set(story, { autoAlpha: 0 });
  gsap.set(steps, { autoAlpha: 0 });
  gsap.set(steps[0], { autoAlpha: 1 });
  gsap.set(words.flat(), { yPercent: WORD_HIDDEN });
  gsap.set(extras.flat(), { autoAlpha: 0, y: RISE.text });
  gsap.set([bigLayers.slice(1), smallLayers.slice(1)], { autoAlpha: 0 });
  gsap.set(bigLayers[0], { clipPath: CLIP.closedX });
  const rings = [story.querySelector('.big-ring')!, story.querySelector('.small-ring')!]; // the dotted line round each photo
  // uncovered as its photo is (CLIP), with room for the ring that stands outside its own box
  const RING = { open: 'inset(-8% -8% -8% -8%)', closedX: 'inset(-8% 108% -8% -8%)', closedY: 'inset(108% -8% -8% -8%)' };
  gsap.set(rings[0], { clipPath: RING.closedX });
  gsap.set(rings[1], { clipPath: RING.closedY });
  gsap.set(smallLayers[0], { clipPath: CLIP.closedY });
  gsap.set(firstImgs, { scale: ZOOM_IN });
  gsap.set(nums.slice(1), { autoAlpha: 0, y: RISE.count });
  gsap.set(progressEl, { autoAlpha: 0 });
  gsap.set('.fill', { clipPath: CLIP.closedX });

  // The progress line shows the step: a third filled on step 01, two thirds on 02, full on 03. It comes in with step 01 already a third full
  // and fills on with each change of step, at the same time (it used to start empty on step 01: it seemed not to answer the scroll). A number is
  // tweened and written as the clip-path on every update; the hero's timeline and the story's both drive it
  const fillEl = story.querySelector<HTMLElement>('.fill')!;
  const fillNow = { v: 0 };
  const paintFill = () => { fillEl.style.clipPath = `inset(0% ${((1 - fillNow.v) * 100).toFixed(2)}% 0% 0%)`; };
  const share = (k: number) => (k + 1) / steps.length;

  // the entrance, as on a laptop: photo masks open while the images settle, the words rise, then the button and the progress line
  const E = S.entrance;
  heroTl.fromTo(rings[0], { clipPath: RING.closedX }, { clipPath: RING.open, duration: E.bigMask, ease: 'power3.out' }, enterAt)
    .fromTo(rings[1], { clipPath: RING.closedY }, { clipPath: RING.open, duration: E.smallMask, ease: 'power3.out' }, enterAt + E.smallDelay);
  heroTl
    .fromTo(story, { autoAlpha: 0 }, { autoAlpha: 1, duration: E.showDur }, enterAt)
    .fromTo(bigLayers[0], { clipPath: CLIP.closedX }, { clipPath: CLIP.open, duration: E.bigMask, ease: 'power3.out' }, enterAt)
    .fromTo(firstImgs[0], { scale: ZOOM_IN }, { scale: 1, duration: E.bigImg, ease: 'power2.out' }, enterAt)
    .fromTo(smallLayers[0], { clipPath: CLIP.closedY }, { clipPath: CLIP.open, duration: E.smallMask, ease: 'power3.out' }, enterAt + E.smallDelay)
    .fromTo(firstImgs[1], { scale: ZOOM_IN }, { scale: 1, duration: E.smallImg, ease: 'power2.out' }, enterAt + E.smallDelay)
    .fromTo(extras[0][0], { autoAlpha: 0, y: RISE.text }, { autoAlpha: 1, y: 0, duration: E.eyebrowDur, ease: 'power3.out' }, enterAt + E.eyebrowAt)
    .fromTo(words[0], { yPercent: WORD_HIDDEN }, { yPercent: 0, duration: E.wordsDur, stagger: E.wordsStagger, ease: 'power3.out' }, enterAt + E.wordsAt)
    .fromTo(extras[0][1], { autoAlpha: 0, y: RISE.text }, { autoAlpha: 1, y: 0, duration: E.buttonDur, ease: 'power3.out' }, enterAt + E.buttonAt)
    .fromTo(progressEl, { autoAlpha: 0 }, { autoAlpha: 1, duration: E.progressDur, ease: 'none' }, enterAt + E.progressAt)
    .fromTo(fillNow, { v: 0 }, { v: share(0), duration: E.progressDur, ease: 'power2.out', onUpdate: paintFill }, enterAt + E.progressAt);

  // `last` steps means `last` transitions, the last one starting at S.first + S.gap * (last - 1); the timeline ends right after it settles
  const end = S.first + S.gap * (last - 1) + S.settled + S.endPad;
  const tl = gsap.timeline({
    defaults: { immediateRender: false },
    scrollTrigger: {
      trigger: storyBox,
      start: heroEnd, // the steps begin where the hero's pin ends
      end: 'bottom bottom', // the sticky story lets go at the bottom of its box
      invalidateOnRefresh: true,
      scrub: S.scrubStory,
    },
  });

  const arriving = STEP.duration - STEP.layerShorter;
  for (let i = 0; i < last; i++) {
    const s = S.first + i * S.gap;
    const n = i + 1;
    tl.fromTo(words[i], { yPercent: 0 }, { yPercent: -WORD_HIDDEN, duration: STEP.wordsOut, stagger: STEP.wordsOutStagger, ease: 'power2.in' }, s)
      .fromTo(extras[i], { autoAlpha: 1, y: 0 }, { autoAlpha: 0, y: -RISE.count, duration: STEP.extrasOut }, s)
      .fromTo(steps[i], { autoAlpha: 1 }, { autoAlpha: 0, duration: INSTANT }, s + STEP.hideAt)
      .fromTo(steps[n], { autoAlpha: 0 }, { autoAlpha: 1, duration: INSTANT }, s + STEP.showAt)
      .fromTo(words[n], { yPercent: WORD_HIDDEN }, { yPercent: 0, duration: STEP.wordsIn, stagger: STEP.wordsInStagger, ease: 'power3.out' }, s + STEP.wordsInAt)
      .fromTo(extras[n], { autoAlpha: 0, y: RISE.text }, { autoAlpha: 1, y: 0, duration: STEP.extrasIn, stagger: STEP.extrasInStagger }, s + STEP.extrasInAt);
    // as on a laptop: the new photo is wiped in over the old one (no double exposure), from alternate sides; the old one drifts in a touch
    const wipeFrom = n % 2 === 1 ? CLIP.closedFromRight : CLIP.closedX;
    [bigLayers, smallLayers].forEach((layers, k) => {
      const at = s + (k === 0 ? 0 : (STEP.smallWipeDelay ?? 0));
      const oldImg = layers[i].querySelector('img')!;
      const newImg = layers[n].querySelector('img')!;
      tl.fromTo(layers[n], { autoAlpha: 1, clipPath: wipeFrom }, { autoAlpha: 1, clipPath: CLIP.open, duration: arriving, ease: STEP.wipeEase ?? 'power3.inOut' }, at)
        .fromTo(newImg, { scale: LAYER_ZOOM_IN }, { scale: 1, duration: arriving, ease: 'power2.out' }, at)
        .fromTo(oldImg, { scale: 1 }, { scale: STEP.oldDrift ?? 1, duration: arriving, ease: 'power1.in' }, at)
        .fromTo(layers[i], { autoAlpha: 1 }, { autoAlpha: 0, duration: INSTANT }, at + arriving);
    });
    tl.fromTo(fillNow, { v: share(i) }, { v: share(n), duration: STEP.duration, ease: 'power1.inOut', onUpdate: paintFill }, s);
    const glide = { duration: STEP.duration, ease: SHAPE_EASE };
    tl.fromTo(bigPath, { attr: { d: bigShapes[i] } }, { attr: { d: bigShapes[n] }, duration: arriving, ease: SHAPE_EASE }, s)
      .fromTo(smallPath, { attr: { d: smallShapes[i] } }, { attr: { d: smallShapes[n] }, duration: arriving, ease: SHAPE_EASE }, s)
      // the photos glide to the opposite sides (the one in front first)
      .fromTo(bigShape, LAYOUT.big[i], { ...LAYOUT.big[n], ...glide }, s + S.leadBig)
      .fromTo(smallShape, LAYOUT.small[i], { ...LAYOUT.small[n], ...glide }, s)
      .fromTo(nums[i], { autoAlpha: 1, y: 0 }, { autoAlpha: 0, y: -RISE.count, duration: STEP.countOut }, s)
      .fromTo(nums[n], { autoAlpha: 0, y: RISE.count }, { autoAlpha: 1, y: 0, duration: STEP.countIn }, s + STEP.countInAt);
  }
  tl.set({}, {}, end); // the last step rests before the page moves on

  // Settling on a step. The scroll is plain (the picture follows it exactly); but when the page has stopped and no finger is on the screen, the picture is never
  // left half-way between two steps: the page glides softly to the nearest step (the time on the timeline at which a step is at rest; never past the moment the
  // next transition begins), leaning the way the page was going. Not at the edges of the story, not while a finger is down, not during the dive.
  const rest = [0];
  for (let k = 1; k <= last; k++) rest.push(S.first + (k - 1) * S.gap + (k < last ? Math.min(S.settled, S.gap - 0.02) : S.settled));
  let settleT = 0;
  let heading = 1; // the way the page was last going (1 = down)
  let lastY = getScrollY();
  // the glide starts at the speed the page already has (an ease-OUT: it begins fast and slows down; an ease-in-out started from a standstill = a pause); a sine
  // curve is the softest of them (it starts only ~1.6x faster than the average speed, a quadratic one 2x)
  const glideEase = (u: number) => Math.sin((u * Math.PI) / 2);
  // Where the page would come to rest `from` (px), and which step that leans to: the way it was going decides (see settleLean)
  // each step is at rest from the moment it has settled until its next transition begins (the rest is long, as on a laptop): a page stopped
  // anywhere in there stays put; only a page stopped half-way through a transition glides to one of its two ends
  const starts = Array.from({ length: last }, (_, k) => S.first + k * S.gap); // transition k > k + 1 begins
  const restFor = (from: number, dir: number) => {
    const st = tl.scrollTrigger!;
    const total = tl.duration();
    const t = ((from - st.start) / (st.end - st.start)) * total;
    const yAt = (u: number) => st.start + (u / total) * (st.end - st.start);
    const k = starts.findIndex((a, j) => t > a && t < rest[j + 1]);
    if (k < 0) return { t, nearest: t, y: from }; // on a step at rest
    const lo = starts[k];
    const hi = rest[k + 1];
    const span = Math.max(1e-6, hi - lo);
    const nearest = dir >= 0 ? ((t - lo) / span > S.settleLean ? hi : lo) : ((hi - t) / span > S.settleLean ? lo : hi);
    return { t, nearest, y: yAt(nearest) };
  };
  // `speed` is how fast the page was going (px/s) when the glide begins. The tempo is the story's own (seconds per unit of its timeline), so a step plays at the
  // same pace whatever the swipe; but never slower than the finger was going: a glide that starts slower than the page's own speed is felt as "it slows down".
  const glideTo = (y: number, speed = 0) => {
    const lenis = getLenis();
    const st = tl.scrollTrigger;
    if (!lenis || !st) return;
    const dist = Math.abs(y - lenis.animatedScroll);
    // always the story's own tempo, however hard the flick (it used to shorten to the finger's speed: a flick played a change of step in 0.35 s).
    // The glide still starts at the finger's speed, so nothing brakes under it: an ease-out whose first slope is that speed, which then slows
    // down over the rest of the time
    const secs = Math.min(S.settleSecs, Math.max(0.5, dist * (tl.duration() / (st.end - st.start)) * S.settleTempo));
    const p = speed > 50 ? Math.min(4, Math.max(1.2, (speed * secs) / Math.max(1, dist))) : 0;
    lenis.scrollTo(y, { duration: secs, easing: p ? (u: number) => 1 - Math.pow(1 - u, p) : glideEase });
  };
  // the finger has just left: ONE motion from here to the step (the coasting and the settling are the same movement, nothing waits for the page to stop)
  // the finger's own speed (px/s) over its last 100 ms: Lenis has already zeroed its own by the time the finger is up
  let trail: Array<[number, number]> = [];
  const onMove = (e: TouchEvent) => {
    const t = e.touches[0];
    if (!t) return;
    const now = performance.now();
    trail.push([now, t.clientY]);
    while (trail.length > 2 && now - trail[0][0] > 100) trail.shift();
  };
  const onDown = () => { trail = []; };
  const fingerSpeed = () => {
    const a = trail[0];
    const b = trail[trail.length - 1];
    trail = [];
    return a && b && b[0] - a[0] > 8 && performance.now() - b[0] < 80 ? (Math.abs(a[1] - b[1]) / (b[0] - a[0])) * 1000 : 0;
  };
  window.addEventListener('touchstart', onDown, { passive: true });
  window.addEventListener('touchmove', onMove, { passive: true });
  const onRelease = () => {
    const speed = fingerSpeed();
    const lenis = getLenis();
    const st = tl.scrollTrigger;
    if (!lenis || !st) return;
    const from = lenis.targetScroll; // where lenis.ts's coasting is taking the page
    if (from <= st.start + 2 || from >= st.end - 2) return;
    const dir = from - lenis.animatedScroll;
    const r = restFor(from, Math.abs(dir) < 1 ? heading : Math.sign(dir));
    if (Math.abs(r.nearest - r.t) < 0.03) return;
    glideTo(r.y, speed);
  };
  window.addEventListener('touchend', onRelease, { passive: true });
  // a page that stopped without a finger (a scrollbar, a jump): the same glide, once it has been still for a moment
  const armSettle = () => {
    window.clearTimeout(settleT);
    settleT = window.setTimeout(() => {
      const lenis = getLenis();
      const st = tl.scrollTrigger;
      if (!lenis || !st) return;
      if (lenis.isTouching || lenis.isScrolling) return armSettle();
      const y = getScrollY();
      if (y <= st.start + 2 || y >= st.end - 2) return;
      const r = restFor(y, heading);
      if (Math.abs(r.nearest - r.t) < 0.03) return;
      glideTo(r.y);
    }, S.settleIdleMs);
  };
  const offSettle = onPageScroll(() => {
    const y = getScrollY();
    if (Math.abs(y - lastY) > 0.5) heading = y > lastY ? 1 : -1;
    lastY = y;
    armSettle();
  });

  return () => {
    ScrollTrigger.removeEventListener('refreshInit', onRefreshInit);
    offSettle();
    window.removeEventListener('touchend', onRelease);
    window.removeEventListener('touchstart', onDown);
    window.removeEventListener('touchmove', onMove);
    window.clearTimeout(settleT);
    tl.scrollTrigger?.kill();
    tl.kill();
    unstick(story, storyBox);
    delete story.dataset.mobile;
    gsap.set(
      [steps, bigShape, smallShape, bigLayers, smallLayers, nums, words.flat(), extras.flat(), story.querySelector('.fill')],
      { clearProps: 'all' },
    );
  };
}
