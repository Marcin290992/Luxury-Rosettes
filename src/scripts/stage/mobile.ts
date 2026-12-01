import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { bigShapes, smallShapes } from './shapes';
import { splitWords } from './text';
import { stickIn, unstick } from './sticky';
import { readEye, originOf } from './eye';
import { initDive, isDiving } from './dive';
import { getLenis } from '../lenis';
import { getScrollY } from '../scroller';
import {
  ZOOM, WASH, STAGE_PHONE as S, STEP_PHONE as STEP, MEDIA, CLIP, WORD_HIDDEN, RISE, ZOOM_IN, LAYER_ZOOM_IN, LEAVE,
  SHAPE_EASE, INSTANT, EYE_FALLBACK,
} from '../settings';

gsap.registerPlugin(ScrollTrigger);

/**
 * Phones and tablets: the hero is pinned (CSS sticky) with the story's entrance, then the story's three steps.
 *
 * The story's pinned layout is made for wide screens, so below 1024px only the HERO is pinned: its whole sequence stays
 * (the dive into the eye, the cream wash, the opening text leaving) and then hands over to the story in a portrait layout.
 * The wash ends on the page colour, so the hand-over has no seam.
 */
export function initMobile() {
  const small = gsap.matchMedia();
  small.add(MEDIA.phone, () => {
    const hero = document.getElementById('hero')!;
    const heroImg = hero.querySelector<HTMLElement>('.hero-img')!;
    const fade = hero.querySelector<HTMLElement>('.hero-fade')!;
    const storyEl = document.getElementById('story')!;
    // One pin for the dive AND the story's entrance. The story is pinned in the very same place from the start (hidden under
    // the zoom), so it never travels in from below: the cream wash completes, then its content arrives where it stands.
    const enterAt = ZOOM + S.enterAfterZoom;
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

    const tl = gsap.timeline({
      defaults: { immediateRender: false },
      scrollTrigger: {
        trigger: heroBox,
        start: 'top top',
        end: () => `+=${heroBox.offsetHeight - hero.offsetHeight}`,
        invalidateOnRefresh: true,
        scrub: S.scrubHero,
      },
    });
    tl.fromTo(
      heroImg,
      { scale: 1, xPercent: 0, yPercent: 0, transformOrigin: origin },
      { scale, xPercent: () => 50 - eye().ox, yPercent: () => 50 - eye().oy, transformOrigin: origin, duration: ZOOM, ease: 'power3.inOut' },
      0,
    )
      .fromTo(fade, { opacity: 0 }, { opacity: 1, duration: ZOOM - WASH, ease: 'power1.in' }, WASH)
      .fromTo('.hero-content', { autoAlpha: 1, y: 0 }, { autoAlpha: 0, y: -RISE.leave, ...LEAVE }, 0);
    tl.set({}, {}, total); // the dive takes the first part of the pin; the entrance of the story the rest

    // the story is pinned in the same place and starts when this pin ends (created in page order; line widths do not
    // matter here, so no waiting for fonts)
    const { cleanup: storyCleanup, next } = buildStoryMobile(storyEl, tl, enterAt, screens);
    document.fonts.ready.then(() => ScrollTrigger.refresh());
    // one gesture plays the dive and the entrance of the story (the whole pin), so it never stops on the empty cream screen. The story's own steps
    // follow the finger (plain scroll): the stepper in dive.ts can take a list of stops (buildStoryMobile().stops) if they are ever to play on their own again.
    const stopDive = initDive(() => [0, heroBox.offsetHeight - hero.offsetHeight], next);

    return () => {
      stopDive();
      storyCleanup();
      unstick(hero, heroBox);
      tl.scrollTrigger?.kill();
      tl.kill();
      gsap.set([heroImg, fade, hero.querySelector('.hero-content')], { clearProps: 'all' });
    };
  });
  return () => small.revert();
}

// ---- the story on tablets and phones (< 1024px) ----------------------------------------------------
// Same three steps as on a laptop, in a portrait layout: two photos on top (in the same morphing shapes; they trade
// sides at every step), the words below, the progress line at the bottom. It is pinned right after the dive into the
// eye; step 01 is already in place while the story rises over the cream, so there is never an empty page.
function buildStoryMobile(story: HTMLElement, heroTl: gsap.core.Timeline, enterAt: number, overlap: number) {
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
  const bigPath = story.querySelector('#clipBig path')!;
  const smallPath = story.querySelector('#clipSmall path')!;
  const words = steps.map((s) => splitWords(s.querySelector<HTMLElement>('.heading')!));
  const extras = steps.map((s) => gsap.utils.toArray<HTMLElement>('.eyebrow, .cta', s));
  const last = steps.length - 1;

  // Sizes and vertical positions of the photos are plain CSS (svh units: they do NOT change when the mobile address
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
  bigPath.setAttribute('d', bigShapes[0]);
  smallPath.setAttribute('d', smallShapes[0]);
  place();
  gsap.set(story, { autoAlpha: 0 });
  gsap.set(steps, { autoAlpha: 0 });
  gsap.set(steps[0], { autoAlpha: 1 });
  gsap.set(words.flat(), { yPercent: WORD_HIDDEN });
  gsap.set(extras.flat(), { autoAlpha: 0, y: RISE.text });
  gsap.set([bigLayers.slice(1), smallLayers.slice(1)], { autoAlpha: 0 });
  gsap.set(bigLayers[0], { clipPath: CLIP.closedX });
  gsap.set(smallLayers[0], { clipPath: CLIP.closedY });
  gsap.set(firstImgs, { scale: ZOOM_IN });
  gsap.set(nums.slice(1), { autoAlpha: 0, y: RISE.count });
  gsap.set(progressEl, { autoAlpha: 0 });
  gsap.set('.fill', { clipPath: CLIP.closedX });

  // the entrance, as on a laptop: photo masks open while the images settle, the words rise, then the button and the progress line
  const E = S.entrance;
  heroTl
    .fromTo(story, { autoAlpha: 0 }, { autoAlpha: 1, duration: E.showDur }, enterAt)
    .fromTo(bigLayers[0], { clipPath: CLIP.closedX }, { clipPath: CLIP.open, duration: E.bigMask, ease: 'power3.out' }, enterAt)
    .fromTo(firstImgs[0], { scale: ZOOM_IN }, { scale: 1, duration: E.bigImg, ease: 'power2.out' }, enterAt)
    .fromTo(smallLayers[0], { clipPath: CLIP.closedY }, { clipPath: CLIP.open, duration: E.smallMask, ease: 'power3.out' }, enterAt + E.smallDelay)
    .fromTo(firstImgs[1], { scale: ZOOM_IN }, { scale: 1, duration: E.smallImg, ease: 'power2.out' }, enterAt + E.smallDelay)
    .fromTo(extras[0][0], { autoAlpha: 0, y: RISE.text }, { autoAlpha: 1, y: 0, duration: E.eyebrowDur, ease: 'power3.out' }, enterAt + E.eyebrowAt)
    .fromTo(words[0], { yPercent: WORD_HIDDEN }, { yPercent: 0, duration: E.wordsDur, stagger: E.wordsStagger, ease: 'power3.out' }, enterAt + E.wordsAt)
    .fromTo(extras[0][1], { autoAlpha: 0, y: RISE.text }, { autoAlpha: 1, y: 0, duration: E.buttonDur, ease: 'power3.out' }, enterAt + E.buttonAt)
    .fromTo(progressEl, { autoAlpha: 0 }, { autoAlpha: 1, duration: E.progressDur, ease: 'none' }, enterAt + E.progressAt);

  // `last` steps means `last` transitions, the last one starting at S.first + S.gap * (last - 1); the timeline ends right after it settles
  const end = S.first + S.gap * (last - 1) + S.settled + S.endPad;
  // The steps are NOT scrubbed by the scroll (the way a pinned story is done on a good phone site): the timeline is paused and the scroll only
  // chooses WHICH step is wanted (see below); the timeline then plays to it on its own clock, whatever the speed of the swipe. A light swipe
  // therefore never leaves two photos half-way over each other, and nothing takes the finger over or moves the page: Lenis is left alone.
  const tl = gsap.timeline({ paused: true, defaults: { immediateRender: false } });
  // the progress line follows the STEPS (it fills as the timeline plays from one step to the next), never the scroll position
  // (a number is tweened and written as the clip-path on every update: GSAP cannot tween the string, the browser shortens it, and the line jumped at the end)
  const fillEl = story.querySelector<HTMLElement>('.fill')!;
  const fillNow = { v: 0 };
  const paintFill = () => { fillEl.style.clipPath = `inset(0% ${((1 - fillNow.v) * 100).toFixed(2)}% 0% 0%)`; };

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
    [bigLayers, smallLayers].forEach((layers) => {
      tl.fromTo(layers[i], { autoAlpha: 1 }, { autoAlpha: 0, duration: STEP.layerOut, ease: 'power1.inOut' }, s)
        .fromTo(layers[n], { autoAlpha: 0, scale: LAYER_ZOOM_IN }, { autoAlpha: 1, scale: 1, duration: arriving, ease: 'power2.out' }, s);
    });
    tl.fromTo(fillNow, { v: i / last }, { v: n / last, duration: STEP.duration, ease: 'none', onUpdate: paintFill }, s);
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

  // the time on the timeline at which each step is at rest (step 01 at 0): never past the moment the next transition begins (S.settled is longer
  // than S.gap: the rest would land inside the next transition and the photo after next would already show through)
  const rest = [0];
  for (let k = 1; k <= last; k++) rest.push(S.first + (k - 1) * S.gap + (k < last ? Math.min(S.settled, S.gap - 0.02) : S.settled));

  // The scroll chooses the step: each threshold (a share of the story's scroll) that the page has passed is one step further. Crossing one plays
  // the timeline on to that step; crossing it back plays it back. A new threshold in the middle of a play simply turns the play to the new goal.
  let want = 0;
  let player: gsap.core.Tween | null = null;
  const goTo = (step: number, instantly = false) => {
    want = step;
    player?.kill();
    const dt = Math.abs(tl.time() - rest[step]);
    if (instantly || dt < 1e-3) {
      tl.time(rest[step]);
      player = null;
      return;
    }
    player = gsap.to(tl, { time: rest[step], duration: dt * S.playRate, ease: S.playEase, overwrite: true, onComplete: () => { player = null; } });
  };
  const stepAt = (st: ScrollTrigger) => {
    const p = st.progress; // 0..1 across the story's scroll
    let n = 0;
    S.stepAt.forEach((t) => { if (p >= t) n++; });
    return Math.min(last, n);
  };
  // ONE SCROLL = ONE STEP. A scroll is a burst of scroll events (the finger and the phone's own coasting after it) that ends when the page has been
  // still for a moment, or a new touch starts. In a burst the page moving S.stepPx in a direction is one step that way, once: a hard flick that
  // covers the whole story is still one step, and the next swipe is the next one. Where the page is on the scroll does not matter (only on a
  // reload in the middle of the story, to put the picture where the scroll is).
  let step = 0;
  let anchor: number | null = null; // where the page was when this scroll began
  let stepped = false; // this scroll has made its step
  let idle = 0;
  const endBurst = () => {
    anchor = null;
    stepped = false;
  };
  // the burst ends when the page has been still AND Lenis has no inertia left (a pause inside the coasting is not the end of the scroll)
  const endWhenStill = () => {
    if (getLenis()?.isScrolling) idle = window.setTimeout(endWhenStill, S.burstIdleMs);
    else endBurst();
  };
  const onTouch = () => endBurst(); // a new finger is a new scroll (it also stops the coasting of the last one)
  window.addEventListener('touchstart', onTouch, { capture: true, passive: true });
  // Coming back above the story: it is put back to step 01 at the moment it is completely hidden (the hero's dive has faded it out), never while any of
  // it is in view, and at once, not played: it is at the start whenever the user comes down to it again.
  const resetToStart = () => {
    step = 0;
    goTo(0, true);
  };
  // (also forwards: at this point the story has no opacity yet, so whatever state it was left in - a step, words half out - is cleared before it fades in again)
  heroTl.call(() => { if (step !== 0 || tl.time() > 0.001) resetToStart(); }, [], enterAt + 0.0001);
  const driver = ScrollTrigger.create({
    trigger: storyBox,
    start: () => heroTl.scrollTrigger!.end, // the steps begin where the hero's pin ends
    end: 'bottom bottom', // the sticky story lets go at the bottom of its box
    invalidateOnRefresh: true,
    onUpdate: (st) => {
      // while a dive carries the page it is not the finger's scroll (it pulls the page across this trigger's start line, which looked like a swipe back)
      if (isDiving()) {
        anchor = null;
        return;
      }
      const y = st.scroll();
      if (anchor === null) anchor = y;
      window.clearTimeout(idle);
      idle = window.setTimeout(endWhenStill, S.burstIdleMs);
      if (stepped) return;
      const d = y - anchor;
      if (Math.abs(d) < S.stepPx) return;
      stepped = true;
      // a hard flick UP is the user leaving the story, not asking for the step before: the steps are not played back in front of them (the story is put back
      // to step 01 when it is hidden, so coming back is a fresh entrance)
      if (d < 0 && Math.abs(getLenis()?.velocity ?? 0) > S.exitFlick) return;
      const next = Math.max(0, Math.min(last, step + Math.sign(d)));
      if (next !== step) {
        step = next;
        goTo(step);
      }
    },
    // leaving through the bottom (a flick that went past the end): the story is left at its last step, never half told
    // (put there at once, not played: a play would still be running, in view, when the user comes back)
    onLeave: () => {
      step = last;
      goTo(last, true);
    },
    // coming back above the story (into the hero's pin): it waits at step 01
    onLeaveBack: () => {
      if (+gsap.getProperty(story, 'opacity') < 0.02) resetToStart();
    },
    // a reload in the middle of the story (or the page measured again): the picture is put where the scroll is, with no play
    onRefresh: (st) => {
      if (!player) {
        step = stepAt(st);
        goTo(step, true);
      }
    },
  });
  step = stepAt(driver);
  goTo(step, true);

  const cleanup = () => {
    ScrollTrigger.removeEventListener('refreshInit', onRefreshInit);
    player?.kill();
    window.clearTimeout(idle);
    window.removeEventListener('touchstart', onTouch, { capture: true } as EventListenerOptions);
    driver.kill();
    gsap.getTweensOf('.fill').forEach((t) => { t.scrollTrigger?.kill(); t.kill(); });
    tl.kill();
    unstick(story, storyBox);
    delete story.dataset.mobile;
    gsap.set(
      [steps, bigShape, smallShape, bigLayers, smallLayers, nums, words.flat(), extras.flat(), story.querySelector('.fill')],
      { clearProps: 'all' },
    );
  };
  // a swipe made while the dive was still playing: when it lands the story goes on to the next step
  const next = () => {
    step = Math.min(last, step + 1);
    goTo(step);
    // the finger that asked for this step may still be moving: that scroll has made its step, it must not make another
    anchor = getScrollY();
    stepped = true;
    window.clearTimeout(idle);
    idle = window.setTimeout(endWhenStill, S.burstIdleMs);
  };
  return { cleanup, next };
}
