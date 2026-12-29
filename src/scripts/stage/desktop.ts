import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { bigShapes, smallShapes } from './shapes';
import { splitWords, wordDelays } from './text';
import { readEye, originOf } from './eye';
import {
  PX_PER_SEC, ZOOM, WASH, WASH_END, INTRO, DIVE_SPEED, DIVE_END, FIRST_STEP, STEP_GAP, HOLD_END, SHEET,
  STAGE_DESKTOP as S, STEP_DESKTOP as STEP, BOXES_DESKTOP, MEDIA, CLIP, WORD_HIDDEN, RISE, ZOOM_IN, LAYER_ZOOM_IN,
  LEAVE, SHAPE_EASE, INSTANT, EYE_FALLBACK, DIVE_PACE, STEP_PACE,
} from '../settings';
import { pacedScroll, type Segment } from './pace';

gsap.registerPlugin(ScrollTrigger);

/**
 * The pinned stage for laptops and wider: hero and story in one scroll-scrubbed timeline, like belgradearbor.rs: nothing takes the scroll over,
 * everything follows the page (smoothed once, by Lenis). The opening (the dive into the eye, the cream wash and the entrance of step 01) is a
 * timeline of its own, played DIVE_SPEED times faster than the steps, so it takes ~1.5 screens of scrolling; its tempo has a limit (pace.ts):
 * scrolled hard, the dive still plays at its own calm pace.
 */
export function initDesktop() {
  const mm = gsap.matchMedia();
  mm.add(MEDIA.stageLaptop, () => {
    const stage = document.getElementById('stage')!;
    const story = document.getElementById('story')!;
    let ctx: gsap.Context | undefined;
    let release: (() => void) | undefined;
    let cancelled = false;

    stage.dataset.stage = '';
    story.dataset.pinned = '';

    // Line breaks depend on the web font, so build once fonts are ready
    document.fonts.ready.then(() => {
      if (cancelled) return;
      ctx = gsap.context(() => {
        release = build(stage, story);
      }, stage);
    });

    return () => {
      cancelled = true;
      ctx?.revert();
      release?.();
      delete stage.dataset.stage;
      delete story.dataset.pinned;
    };
  });
  return () => mm.revert();
}

/** Builds the stage timeline; returns what to undo outside the GSAP context (the global refresh listener). */
function build(stage: HTMLElement, story: HTMLElement) {
  const q = <T extends HTMLElement>(sel: string) => gsap.utils.toArray<T>(sel, story);

  const heroImg = stage.querySelector<HTMLElement>('.hero-img')!;
  const fade = stage.querySelector<HTMLElement>('.hero-fade')!;
  const steps = q('.step');
  const bigLayers = q('.big .layer');
  const smallLayers = q('.small .layer');
  const nums = q('.num');
  const bigPath = [story.querySelector('#clipBig path')!, story.querySelector('.big-ring path')!];
  const smallPath = [story.querySelector('#clipSmall path')!, story.querySelector('.small-ring path')!];
  const words = steps.map((s) => splitWords(s.querySelector<HTMLElement>('.heading')!));
  const extras = steps.map((s) => gsap.utils.toArray<HTMLElement>('.eyebrow, .cta', s));
  const firstImgs = [bigLayers[0], smallLayers[0]].map((l) => l.querySelector('img')!);
  const last = steps.length - 1;
  const bigShape = story.querySelector<HTMLElement>('.big')!;
  const smallShape = story.querySelector<HTMLElement>('.small')!;
  const progressEl = story.querySelector<HTMLElement>('.progress')!;
  // Layout alternates every step: even = text left / photos right, odd = photos left / text right.
  // Offsets (vw) from the even layout to the odd one.
  // Everything in px (functions, re-measured on resize) so the photos always clear the nav pill and the
  // bottom edge, whatever the screen height.
  const areaH = () => window.innerHeight - S.navHeight - S.bottomPad;
  const textShift = () => window.innerWidth * S.textShift;
  // Photo boxes per layout: left/width in vw, top/height as a fraction of the free height.
  // The two swap roles: one grows while the other shrinks, and they trade places.
  const box = ([l, t, w, h]: number[]) => ({
    left: () => (l * window.innerWidth) / 100,
    top: () => S.navHeight + t * areaH(),
    width: () => (w * window.innerWidth) / 100,
    height: () => h * areaH(),
  });
  const LAYOUT = { big: BOXES_DESKTOP.big.map(box), small: BOXES_DESKTOP.small.map(box) };

  // ---- starting state (everything the timeline animates *from*) ----
  bigPath.forEach((path) => path.setAttribute('d', bigShapes[0]));
  smallPath.forEach((path) => path.setAttribute('d', smallShapes[0]));
  // the spot of the eye on screen is worked out by the hero (it depends on how the photo is cropped)
  const eye = () => readEye(heroImg, EYE_FALLBACK.laptop);
  const origin = () => originOf(eye());
  gsap.set(heroImg, { transformOrigin: origin });
  gsap.set(steps, { autoAlpha: 0 });
  gsap.set(steps[0], { autoAlpha: 1 });
  const placeStart = () => {
    gsap.set(bigShape, { ...LAYOUT.big[0], right: 'auto', bottom: 'auto' });
    gsap.set(smallShape, { ...LAYOUT.small[0], right: 'auto', bottom: 'auto' });
  };
  placeStart();
  // px values go stale on resize: re-place before ScrollTrigger re-measures (the timeline then re-renders them)
  const onRefreshInit = () => {
    if ('stage' in stage.dataset) placeStart();
  };
  ScrollTrigger.addEventListener('refreshInit', onRefreshInit);
  steps.forEach((st, i) => gsap.set(st, { x: () => (i % 2 ? textShift() : 0) }));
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
  gsap.set(nums, { autoAlpha: 0, y: RISE.count });
  gsap.set(nums[0], { autoAlpha: 1, y: 0 }); // the counter rides in with the progress line
  gsap.set('.progress', { autoAlpha: 0 });
  gsap.set('.fill', { clipPath: CLIP.closedX });

  // First real section after the stage (Astro can put <script>/<style> tags in between). Found before the
  // pin exists, pinning wraps the stage in a spacer element. It starts one screen early (margin-top: -100vh)
  // so that it slides over the last step instead of following it.
  let next = stage.nextElementSibling as HTMLElement | null;
  while (next && /^(SCRIPT|STYLE|LINK)$/.test(next.tagName)) next = next.nextElementSibling as HTMLElement | null;
  if (next) gsap.set(next, { marginTop: S.nextOverlap });

  // pin length = the sequence + a pause on the finished step + one screen of scrolling during which the next section covers the stage
  const coverAt = HOLD_END + (window.innerHeight * SHEET.storyPause) / PX_PER_SEC;
  const total = coverAt + window.innerHeight / PX_PER_SEC;

  const tl = gsap.timeline({ defaults: { immediateRender: false }, paused: true });

  // The opening, in its own units (scaled into the stage timeline below)
  const head = gsap.timeline({ defaults: { immediateRender: false } });

  // 1. Zoom into the eye, then the screen turns cream
  head.fromTo(
    heroImg,
    { scale: 1, xPercent: 0, yPercent: 0, transformOrigin: origin },
    {
      scale: S.diveScale,
      xPercent: () => 50 - eye().ox,
      yPercent: () => 50 - eye().oy,
      transformOrigin: origin,
      duration: ZOOM,
      ease: S.diveEase,
    },
    0,
  ).fromTo(fade, { opacity: 0 }, { opacity: 1, duration: WASH_END - WASH, ease: S.washEase }, WASH);

  // the opening text and scroll cue leave as soon as the dive begins
  head.fromTo('.hero-content', { autoAlpha: 1, y: 0 }, { autoAlpha: 0, y: -RISE.leave, ...LEAVE }, 0);

  // 2. Entrance: masks open, images settle from a slow zoom, heading rises line by line
  const E = S.entrance;
  const wordsAt = INTRO + E.wordsAt;
  head.fromTo(rings[0], { clipPath: RING.closedX }, { clipPath: RING.open, duration: E.bigMask, ease: 'power3.out' }, INTRO)
    .fromTo(rings[1], { clipPath: RING.closedY }, { clipPath: RING.open, duration: E.smallMask, ease: 'power3.out' }, INTRO + E.smallDelay);
  head.fromTo(bigLayers[0], { clipPath: CLIP.closedX }, { clipPath: CLIP.open, duration: E.bigMask, ease: 'power3.out' }, INTRO)
    .fromTo(firstImgs[0], { scale: ZOOM_IN }, { scale: 1, duration: E.bigImg, ease: 'power2.out' }, INTRO)
    .fromTo(smallLayers[0], { clipPath: CLIP.closedY }, { clipPath: CLIP.open, duration: E.smallMask, ease: 'power3.out' }, INTRO + E.smallDelay)
    .fromTo(firstImgs[1], { scale: ZOOM_IN }, { scale: 1, duration: E.smallImg, ease: 'power2.out' }, INTRO + E.smallDelay)
    .fromTo(extras[0][0], { autoAlpha: 0, y: RISE.text }, { autoAlpha: 1, y: 0, duration: E.eyebrowDur }, INTRO + E.eyebrowAt);
  const intro = wordDelays(words[0], E.lineDelay);
  words[0].forEach((w, i) =>
    head.fromTo(w, { yPercent: WORD_HIDDEN }, { yPercent: 0, duration: E.wordsDur, ease: 'power3.out' }, wordsAt + intro.delays[i]),
  );
  head.fromTo(
    extras[0][1],
    { autoAlpha: 0, y: RISE.text },
    { autoAlpha: 1, y: 0, duration: E.buttonDur, ease: 'power3.out' },
    wordsAt + intro.lines * E.lineDelay + E.buttonAfterWords,
  ).fromTo('.progress', { autoAlpha: 0 }, { autoAlpha: 1, duration: S.progressFade, ease: 'none' }, INTRO + S.progressAt);

  tl.add(head.timeScale(DIVE_SPEED), 0);

  // progress line fills across all steps
  const fillFrom = (INTRO + S.fillAt) / DIVE_SPEED;
  tl.fromTo('.fill', { clipPath: CLIP.closedX }, { clipPath: CLIP.open, duration: HOLD_END - fillFrom, ease: 'none' }, fillFrom);

  // 3. Step transitions 01>02>03 (scrubbed): text swaps, photos are wiped in by a mask (never two half-faded photos on top of each other),
  //    shapes morph, counter flips
  for (let i = 0; i < last; i++) {
    const s = FIRST_STEP + i * STEP_GAP;
    const next = i + 1;
    // text
    tl.fromTo(words[i], { yPercent: 0 }, { yPercent: -WORD_HIDDEN, duration: STEP.wordsOut, stagger: STEP.wordsOutStagger, ease: 'power2.in' }, s)
      .fromTo(extras[i], { autoAlpha: 1, y: 0 }, { autoAlpha: 0, y: -RISE.count, duration: STEP.extrasOut }, s)
      .fromTo(steps[i], { autoAlpha: 1 }, { autoAlpha: 0, duration: INSTANT }, s + STEP.hideAt)
      .fromTo(steps[next], { autoAlpha: 0 }, { autoAlpha: 1, duration: INSTANT }, s + STEP.showAt)
      .fromTo(words[next], { yPercent: WORD_HIDDEN }, { yPercent: 0, duration: STEP.wordsIn, stagger: STEP.wordsInStagger, ease: 'power3.out' }, s + STEP.wordsInAt)
      .fromTo(extras[next], { autoAlpha: 0, y: RISE.text }, { autoAlpha: 1, y: 0, duration: STEP.extrasIn, stagger: STEP.extrasInStagger }, s + STEP.extrasInAt);
    // photos: the new one is wiped in over the old one from the side the shapes travel towards, settling from a slight zoom; the old one
    // stays whole underneath, drifting in a little, and is hidden once it is covered
    const arriving = STEP.duration - STEP.layerShorter;
    const toOddWipe = next % 2 === 1;
    const wipeFrom = toOddWipe ? CLIP.closedFromRight : CLIP.closedX;
    [bigLayers, smallLayers].forEach((layers, k) => {
      const at = s + (k === 0 ? 0 : (STEP.smallWipeDelay ?? 0));
      const oldImg = layers[i].querySelector('img')!;
      const newImg = layers[next].querySelector('img')!;
      tl.fromTo(layers[next], { autoAlpha: 1, clipPath: wipeFrom }, { autoAlpha: 1, clipPath: CLIP.open, duration: arriving, ease: STEP.wipeEase ?? 'power3.inOut' }, at)
        .fromTo(newImg, { scale: LAYER_ZOOM_IN }, { scale: 1, duration: arriving, ease: 'power2.out' }, at)
        .fromTo(oldImg, { scale: 1 }, { scale: STEP.oldDrift ?? 1, duration: arriving, ease: 'power1.in' }, at)
        .fromTo(layers[i], { autoAlpha: 1 }, { autoAlpha: 0, duration: INSTANT }, at + arriving);
    });
    tl.fromTo(bigPath, { attr: { d: bigShapes[i] } }, { attr: { d: bigShapes[next] }, duration: arriving, ease: SHAPE_EASE }, s)
      .fromTo(smallPath, { attr: { d: smallShapes[i] } }, { attr: { d: smallShapes[next] }, duration: arriving, ease: SHAPE_EASE }, s);
    // layout swap: photos glide left (or back right), the new text appears on the opposite side
    const toOdd = next % 2 === 1;
    // the photo in front travels first, so at the halfway point the two have a gap between them,
    // that is when their layers trade places, where it can't be seen
    const glide = { duration: STEP.duration, ease: SHAPE_EASE };
    tl.fromTo(bigShape, LAYOUT.big[i], { ...LAYOUT.big[next], ...glide }, s + (toOdd ? S.lead : 0))
      .fromTo(smallShape, LAYOUT.small[i], { ...LAYOUT.small[next], ...glide }, s + (toOdd ? 0 : S.lead))
      .fromTo(progressEl, { x: () => (toOdd ? 0 : textShift()) }, { x: () => (toOdd ? textShift() : 0), ...glide }, s);
    // the smaller photo always lies on top: layers trade places once the two are about the same size
    tl.set(bigShape, { zIndex: toOdd ? 3 : 1 }, s + S.lead / 2 + STEP.duration / 2);
    // counter
    tl.fromTo(nums[i], { autoAlpha: 1, y: 0 }, { autoAlpha: 0, y: -RISE.count, duration: STEP.countOut }, s)
      .fromTo(nums[next], { autoAlpha: 0, y: RISE.count }, { autoAlpha: 1, y: 0, duration: STEP.countIn }, s + STEP.countInAt);
  }

  // The timeline simply holds on step 03 for the last screen of the pin, that is where the next section
  // slides over the stage (it has margin-top: -100vh, see ScrollExpand). The parallax below is tied 1:1 to
  // that section's position (no scrub lag), so the stage drifts up and dims exactly as it is being covered.
  tl.set({}, {}, total);

  // follows the scroll, with a speed limit on the moves (the opening, each change of step), never at rest half-way through one (see pace.ts).
  // A change of step lasts until its last word and its button are in (later than the photos and the shapes)
  const changeLength = (i: number) =>
    Math.max(
      STEP.duration + S.lead,
      STEP.wordsInAt + STEP.wordsIn + STEP.wordsInStagger * (words[i + 1].length - 1),
      STEP.extrasInAt + STEP.extrasIn + STEP.extrasInStagger * (extras[i + 1].length - 1),
    );
  const moves: Segment[] = [
    // back up it is quicker, quickest at first: step 01 leaving under the cream (its entrance backwards), then the dive itself
    { from: 0, to: DIVE_END, minSecs: DIVE_PACE.minSecs, back: { minSecs: DIVE_PACE.backSecs, quickAbove: WASH_END / DIVE_SPEED } },
    ...Array.from({ length: last }, (_, i) => {
      const from = FIRST_STEP + i * STEP_GAP;
      return { from, to: Math.min(from + changeLength(i), from + STEP_GAP - 0.05), minSecs: STEP_PACE.minSecs };
    }),
  ];
  // each move plays calmly while the page is anywhere from the end of the move before it to the start of the next one (after the last: until the
  // next section starts to cover the stage)
  moves.forEach((m, i) => (m.calm = [i ? moves[i - 1].to : 0, moves[i + 1]?.from ?? coverAt]));
  const paced = pacedScroll(
    tl,
    {
      trigger: stage,
      start: 'top top',
      end: `+=${total * PX_PER_SEC}`,
      pin: true,
      anticipatePin: 1,
      invalidateOnRefresh: true, // the eye's spot depends on the window size
      refreshPriority: 2, // measured first: the sections below depend on this pin's spacer
    },
    () => moves,
  );

  if (next) {
    gsap
      .timeline({ scrollTrigger: { trigger: next, start: 'top bottom', end: 'top top', scrub: true, invalidateOnRefresh: true, refreshPriority: 1 } })
      .fromTo(story, { y: 0 }, { y: -window.innerHeight * S.coverParallax.story, ease: 'none' }, 0)
      .fromTo('.stage-dim', { opacity: 0 }, { opacity: S.coverParallax.dim, ease: 'none' }, 0);
    // the arriving photo throws a soft shade on what it covers (off screen once it has arrived)
    const sheet = next.querySelector<HTMLElement>('.se-stage');
    if (sheet) gsap.set(sheet, { boxShadow: SHEET.shadow });
  }

  return () => {
    paced.kill();
    ScrollTrigger.removeEventListener('refreshInit', onRefreshInit);
  };
}
