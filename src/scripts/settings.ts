// Every tunable number of the scroll sequences, in one place. Times are in timeline seconds (one unit of a
// scrubbed timeline is "one beat" of scrolling), distances in px / vw / screens as named.

// TEMPORARY: false = the WebGL scenes (Luxury Rosettes spiral) are off and their plain fallbacks show. Used to test whether
// WebGL causes the flicker at the start of the page transition on iPhone. Set back to true to turn them on.
export const WEBGL_ENABLED = true;

// ---- shared ----------------------------------------------------------------------------------------------------------
export const MEDIA = {
  laptop: '(min-width: 1024px) and (prefers-reduced-motion: no-preference)',
  phone: '(max-width: 1023px) and (prefers-reduced-motion: no-preference)',
  // the home page's story: a tablet held upright has the phone's layout up to 1199px (in the laptop's one the photos were tall and narrow there)
  stageLaptop: '(min-width: 1200px) and (prefers-reduced-motion: no-preference), (min-width: 1024px) and (orientation: landscape) and (prefers-reduced-motion: no-preference)',
  stagePhone: '(max-width: 1023px) and (prefers-reduced-motion: no-preference), (max-width: 1199px) and (orientation: portrait) and (prefers-reduced-motion: no-preference)',
};
export const CLIP = {
  open: 'inset(0% 0% 0% 0%)',
  closedX: 'inset(0% 100% 0% 0%)', // opens from the left towards the right
  closedY: 'inset(100% 0% 0% 0%)', // opens from the bottom upwards
  closedFromRight: 'inset(0% 0% 0% 100%)', // opens from the right towards the left
};
export const WORD_HIDDEN = 115; // yPercent of a heading word waiting below (or gone above) its mask
export const RISE = { text: 16, block: 24, card: 28, count: 12, leave: 40 }; // px things travel while fading in or out
export const ZOOM_IN = 1.3; // scale a photo starts at before it settles to 1
export const LAYER_ZOOM_IN = 1.12; // same, for a layer arriving in a step transition
export const LEAVE = { duration: 0.9, ease: 'power2.in' }; // the hero's opening text going away
export const SMOOTH_WHEEL = { duration: 1.6, wheelMultiplier: 0.65 }; // Lenis on the wheel: how long one notch glides, and how far. Heavy and slow on purpose: the whole page is tuned to it (lerp 0.1 / multiplier 1, like belgradearbor.rs, made every section race)
// a finger (phones, tablets): Lenis follows the finger with this much lag. Lower = heavier (its default is 0.075); touchMultiplier < 1 = the page moves less than the finger.
// It used to be as heavy as the wheel (0.05 and 0.8) and felt stiff under a finger: the page lagged behind it and moved less than it. Now it follows the finger
// closely (a finger wants the page right under it) and keeps only a little softness. For the native feel of the phone's own scrolling: syncTouch: false.
// To tune the feel on a real phone without a rebuild: open any page with ?tau=360&coastmax=900&gain=0.35&settle=1.2 (each one is kept for the session;
// an empty value, e.g. ?lerp=, brings the default back).
const tune = (name: string, fallback: number) => {
  if (typeof window === 'undefined') return fallback;
  try {
    const q = new URLSearchParams(location.search).get(name);
    if (q !== null) sessionStorage.setItem(`lr-${name}`, q);
    const v = parseFloat(sessionStorage.getItem(`lr-${name}`) ?? '');
    return Number.isFinite(v) ? v : fallback;
  } catch {
    return fallback;
  }
};
// A Mac's trackpad and Magic Mouse go on sending movement long after a flick, and the page flew through its sections. There the wheel has a
// speed limit: `perSecond` px of page per second, after a first `burst` px taken at once (so a small movement answers in full).
export const MAC_WHEEL_LIMIT = { perSecond: tune('macspeed', 1400), burst: tune('macburst', 400) };
// A finger: the page follows it 1:1; after it leaves, lenis.ts adds a coasting of its own (proportional to the release speed, softly capped): Lenis's own
// grows as a POWER of the speed (a medium flick stopped dead, a hard one flew through sections).
// lerp = how softly that coasting is eased (lower = a longer, softer glide; 0.5 and 0.3 stop within 200 ms = abrupt).
export const SMOOTH_TOUCH = { syncTouch: true, syncTouchLerp: tune('lerp', 0.17), touchInertiaExponent: 1, touchMultiplier: 1 };
// "Premium" feel: how much the page moves for a given finger movement depends on how fast the finger goes. A slow or normal swipe moves the page LESS than the finger
// (heavy, in control); a fast one moves it MORE (it flies only when the user is fast). gain = base + slope * (finger speed in px/ms), at most max.
export const SMOOTH_TOUCH_GAIN = { base: tune('gain', 0.68), slope: tune('gainslope', 0.08), max: 1.05 }; // the whole page has the hero dive's calm pace (about 200-350 px/s)
export const SMOOTH_TOUCH_GAIN_AFTER_EXPAND = 0.98; // lighter touch from the home page's expanding photo onward
// After the finger leaves, the page keeps going at the speed it had and slows down EXPONENTIALLY, like a real fling (friction): its speed falls by 63% every TAU ms
// (so it has gone almost everywhere after ~4-5 TAU). A longer TAU = a longer, smoother glide. The distance it covers is (speed x TAU), softly capped at COAST_MAX.
export const SMOOTH_TOUCH_COAST_TAU = tune('tau', 150); // ms
export const SMOOTH_TOUCH_COAST_MAX = tune('coastmax', 900); // px: the most the page coasts after the finger leaves, however hard the flick (0 = Lenis's own coasting)

// ---- story stage: the timeline layout shared by the laptop and the phone versions -----------------------------------------
export const PX_PER_SEC = 460; // laptops: px of scrolling per timeline unit of the story. A change of step is ~1.2 screens with its rest (was 860: ~2.6 screens, too much scrolling). Its tempo is not set by this but by STEP_PACE: scrolled hard, it never plays faster than that, and it never stops half-way (stage/pace.ts)
export const ZOOM = 1.6; // zoom into the eye (was 2.4: it now ends sooner, so less scrolling is spent on it)
// The hero photo is only 2048 px wide and the dive enlarges it up to 4.5x, so past ~1.5x it is soft and past ~2.5x it shows its pixels: the cream wash
// must cover it before that. It starts early (the photo is then 1.2x) and is nearly complete when the photo is about 3x (the zoom goes on to its end, unseen, under it).
// (It used to start at 1.1, when the photo was 4.2x, and finish at 1.6: for 40% of the dive the pixelated photo was in plain view.)
export const WASH = 0.45; // cream wash starts
export const WASH_END = 0.95; // cream wash is complete (the zoom itself ends at ZOOM)
export const INTRO = WASH + 0.45; // laptops: photos + text start entering just before the cream has covered the eye: a small overlap, no empty cream screen (0.3 started too early; ZOOM + 0.25 left ~0.9 units of plain cream)
export const DIVE_SPEED = 0.82; // laptops: the opening (dive into the eye, wash, entrance of step 01) plays this many times as fast as the steps, so it takes ~1.5 screens of scrolling at PX_PER_SEC. Its tempo is not set here but by DIVE_PACE
export const DIVE_END = (INTRO + 1.55) / DIVE_SPEED; // laptops: where the opening ends (entrance of step 01 done), in stage units
export const STEP_REST = 0.85; // laptops: STEP_GAP - STEP_DUR. A change of step really runs ~2.15 units (the words and the button come in after the photos), so a step rests complete for ~0.3 units before the next change: enough, since the page never stops half-way through a change (was 1.2 at 860 px per unit)
export const FIRST_STEP = DIVE_END + 0.3; // when step 01 > 02 starts: step 01 rests complete as long as the others do (a change runs ~2.15 units of STEP_GAP, so ~0.3 are left)
export const STEP_GAP = 1.6 + STEP_REST; // distance between step transitions: the transition (STEP_DUR) + the rest
export const STEP_DUR = 1.6;
export const HOLD_END = FIRST_STEP + STEP_GAP + STEP_DUR + STEP_REST; // step 03 stays until here; the last screen of the pin is the next section covering it

// ---- a section that comes over the one before it (laptops): sharp corners, only a shade ------------------------------------------------------------------
export const SHEET = {
  shadow: '0 -24px 60px rgba(0, 0, 0, 0.28)', // the soft shade it throws on what it covers
  storyPause: 0.45, // screens of scrolling the finished step 03 stands still before the expanding photo starts to come over it
};

// ---- the dive into the eye: its tempo (stage/pace.ts) ------------------------------------------------------------------------
// The dive follows the scroll, but never faster than this: scrolled slowly it follows the page exactly, scrolled hard it plays at this calm tempo.
// To try another tempo without a rebuild: open the home page with ?divesecs=3 (kept for the session; ?divesecs= brings the default back).
export const DIVE_PACE = {
  minSecs: tune('divesecs', 3), // the opening (dive, cream wash, entrance of step 01) takes at least this many seconds. Higher = calmer
  // laptops, going back up from step 01 to the hero: quicker than the way down. To try: ?backsecs=2.2 (kept for the session)
  backSecs: tune('backsecs', 1.7),
  // phones and tablets (a finger): the same limit, shorter, so the picture still answers the swipe. To try: ?touchsecs=2 (kept for the session)
  touchSecs: tune('touchsecs', 1.6),
  hurry: 3, // far behind (more than the whole opening), it goes this many times faster per opening's length it is behind
  exactWithin: 0.05, // past the opening: closer than this (timeline units, ~40 px) it is exactly with the page
  catchUpSecs: 0.3, // past the opening, catching up from further behind: a soft glide with this time constant, never a jump
  awaySecs: 0.12, // the stage out of sight: it catches up this fast
  pastPx: 250, // phones: past the end of the hero's pin, with the dive still playing, it hurries once more (DIVE_PACE.hurry) for every this many px the page has gone on
  settleIdleMs: 160, // the page stopped inside the opening for this long: it glides on to the end of the opening (or back to the top, going up)
  wheelIdleMs: 140, // wheel / trackpad: no new input for this long and the page's glide would end inside a move: the glide to its end takes over at once
  restWithin: 0.03, // timeline units: closer than this to the top or to the end of the opening counts as being there
  stillPxPerFrame: 1.5, // the page moves slower than this (px per frame): it counts as stopped
};
// laptops: a change of step (01 > 02 > 03) never plays faster than this, and the page never stops half-way through one (stage/pace.ts).
// To try another tempo without a rebuild: ?stepsecs=2.4 (kept for the session).
export const STEP_PACE = {
  minSecs: tune('stepsecs', 1.8), // the whole change (photos, shapes, words, button) takes at least this many seconds
};

// ---- story stage on laptops ------------------------------------------------------------------------------------------
export const STAGE_DESKTOP = {
  navHeight: 122, // px reserved at the top for the nav pill
  bottomPad: 28, // px kept free at the bottom
  textShift: 0.51, // share of the width the text and the progress line travel between the even and the odd layout
  diveScale: 4.5, // how far the hero photo is enlarged at the end of the dive (was 7)
  diveEase: 'power2.inOut', // the movement spread more evenly over the dive (power3 did nearly all of it in the middle third: the zoom looked rushed even at a calm tempo)
  washEase: 'sine.inOut',
  nextOverlap: '-100vh', // the section after the stage starts one screen early and slides over it
  coverParallax: { story: 0.22, dim: 0.5 }, // while it is covered: share of a screen the story drifts up, final dim opacity
  fillAt: 1.5, // after INTRO
  progressAt: 0.9, // after INTRO
  progressFade: 0.8,
  lead: 0.25, // the photo in front travels first, so the two never overlap while they trade places
  // entrance, relative to INTRO
  entrance: {
    bigMask: 1.4,
    bigImg: 2.2,
    smallDelay: 0.15,
    smallMask: 1.3,
    smallImg: 2,
    eyebrowAt: 0.05,
    eyebrowDur: 0.8,
    wordsAt: 0.12,
    wordsDur: 0.9,
    lineDelay: 0.14,
    buttonAfterWords: 0.35,
    buttonDur: 0.8,
  },
};
// Photo boxes per layout: left/width in vw, top/height as a fraction of the free height. The two photos swap roles:
// one grows while the other shrinks, and they trade places. [left, top, width, height] for steps 01, 02, 03.
export const BOXES_DESKTOP = {
  big: [[65, 0, 32, 1], [27, 0, 15, 0.46], [58, 0.1, 38, 0.88]],
  small: [[46.5, 0.54, 16.5, 0.46], [3, 0.2, 28, 0.78], [45.5, 0.04, 16.5, 0.44]],
};

// ---- story stage on phones -------------------------------------------------------------------------------------------
export const STAGE_PHONE = {
  scrubStory: true, // as on a laptop: no catch-up lag (was 0.85)
  pinScreens: 1.5, // screens of swiping for the dive and the entrance of step 01 (was 2: too much scrolling; the dive follows the finger, and a page stopped half-way glides on to step 01, see pace.ts)
  entranceLength: 1.55, // the hero timeline ends right after the entrance (the last bit of an ease-out is not visible)
  storyScreens: 3, // screens of swiping for the three steps: ~1.5 per change of step (was 5.5: ~2.9 per change, too much scrolling). The tempo of a change is the settle's (settleTempo), not this
  settleIdleMs: 180, // the page has been still this long (and no finger is down): the story glides to the nearest step
  settleSecs: tune('settle', 2.4), // the longest the glide to a step takes
  settleTempo: tune('tempo', 1.0), // seconds per unit of the story's timeline: a step plays at the same tempo whatever the length of the swipe (the hero's dive: ~1.5)
  settleLean: 0.08, // share of the way to the next step after which a stopped page goes on to it (below it, it goes back); small, because the page moves less than the finger
  eyeFallbackWidth: 0.12, // share of the screen width, when the hero could not measure the eye
  eyeFill: 0.65, // the eye should fill this much of the short side of the screen (was 0.9)
  scaleMin: 2.4,
  scaleMax: 5,
  storyZ: 2,
  first: 0, // the first change starts right where step 01 is complete (the end of the hero's pin): a swipe either way answers at once (0.15 was a stretch where nothing moved)
  gap: 1.9, // = settled: a step is complete exactly where the next change begins, no rest between (the page glides to a step and stays there anyway). A rest was a stretch of swiping where nothing answered, the first swipe on a step seemed lost (was 2.1)
  duration: 1.4,
  settled: 1.9, // after this many time units a step's words and button are all in place
  endPad: 0.15,
  leadBig: 0.12, // the photo in front travels first
  // left edge of each photo per step, as a share of the width (sizes and tops are plain CSS in svh units)
  left: { big: [0.34, 0.04, 0.34], small: [0.04, 0.59, 0.04] },
  entrance: {
    showDur: 0.01,
    bigMask: 1.1,
    bigImg: 1.6,
    smallDelay: 0.12,
    smallMask: 1,
    smallImg: 1.5,
    eyebrowAt: 0.1,
    eyebrowDur: 0.6,
    wordsAt: 0.2,
    wordsDur: 0.8,
    wordsStagger: 0.03,
    buttonAt: 0.9,
    buttonDur: 0.6,
    progressAt: 0.8,
    progressDur: 0.6,
  },
};

// How a step hands over to the next one. Offsets are from the start of the transition; same keys on both devices.
export interface StepTiming {
  duration: number;
  wordsOut: number;
  wordsOutStagger: number;
  extrasOut: number;
  hideAt: number; // the old step is hidden
  showAt: number; // the new step is shown
  wordsInAt: number;
  wordsIn: number;
  wordsInStagger: number;
  extrasInAt: number;
  extrasIn: number;
  extrasInStagger: number;
  layerOut: number;
  layerShorter: number; // the incoming layer and the morph run this much shorter than the transition
  wipeEase?: string; // laptops: how the mask wipes the new photo in
  smallWipeDelay?: number; // laptops: the small photo's wipe starts this much after the big one's
  oldDrift?: number; // laptops: the covered photo zooms in this far while it is being wiped over
  countOut: number;
  countIn: number;
  countInAt: number;
}
export const STEP_DESKTOP: StepTiming = {
  duration: STEP_DUR,
  wordsOut: 0.5,
  wordsOutStagger: 0.015,
  extrasOut: 0.35,
  hideAt: 0.6,
  showAt: 0.05,
  wordsInAt: 0.75, // the new heading starts rising while the photos are halfway across (was 1: half a screen with no words at all)
  wordsIn: 0.9,
  wordsInStagger: 0.04,
  extrasInAt: 1.15, // (was 1.5)
  extrasIn: 0.8,
  extrasInStagger: 0.1,
  layerOut: 0.9,
  layerShorter: 0.3,
  wipeEase: 'power3.inOut',
  smallWipeDelay: 0.15,
  oldDrift: 1.08,
  countOut: 0.4,
  countIn: 0.5,
  countInAt: 0.2,
};
export const STEP_PHONE: StepTiming = {
  duration: STAGE_PHONE.duration,
  wordsOut: 0.5,
  wordsOutStagger: 0.012,
  extrasOut: 0.35,
  hideAt: 0.55,
  showAt: 0.05,
  wordsInAt: 0.65, // the new words start rising while the photos are still wiping in (was 0.76 with the step shown at 0.62: an empty gap under the photos)
  wordsIn: 0.8,
  wordsInStagger: 0.03,
  extrasInAt: 1.1,
  extrasIn: 0.7,
  extrasInStagger: 0.1,
  layerOut: 0.8,
  layerShorter: 0.2,
  wipeEase: 'power3.inOut', // photos: a mask wipe as on a laptop (was an opacity crossfade)
  smallWipeDelay: 0.15,
  oldDrift: 1.08,
  countOut: 0.4,
  countIn: 0.5,
  countInAt: 0.2,
};
export const SHAPE_EASE = 'power3.inOut';
export const INSTANT = 0.01; // a visibility flip: effectively instant, but still part of a timeline

// ---- cats row (chapter 4) --------------------------------------------------------------------------------------------
export const CATS = {
  smooth: 1.2, // scrub lag on laptops: same "cinematic" feel as the stage before it
  hold: 0.3, // (was 0.5) screens of scrolling spent resting on the last cat, so the row doesn't end abruptly
  arrivalExit: { stage: 0.18, dim: 0.7 }, // the photo behind the arriving sheet: share of a screen it drifts up, final dim
  photoDrift: 4.5, // % the photos drift against their card while the row slides
  firstShare: 0.55, // share of the arrival after which the cats already on screen play
  visibleAtStart: 0.98, // a card counts as on screen when its left edge is left of this share of the width
  laterStart: 'left 92%',
  card: { mask: 2.2, img: 3.2, textAt: 0.9, text: 0.8, textStagger: 0.1 },
  intro: { dur: 0.9, stagger: 0.12 },
  firstCards: { at: 0.25, step: 0.22 },
};
export const CATS_PHONE = {
  screensPerCat: 0.5, // screens of swiping per cat: a phone is about twice as tall as wide, so half a screen of swiping moves the row one screen sideways, at the speed of the finger (0.95 moved it at half the speed: it felt heavy)
  endHold: 0.5, // screens of swiping the last cat rests for, so the page cannot be flung past it
  scrub: 0.35, // a little catch-up keeps the row and its photos smooth without pulling against the finger (0.65 lagged behind it)
  photoScale: 1.12, // the photos are simply there (no mask, no zoom)
  drift: 5, // % the photo drifts against its card
  driftSpan: 2, // in screens
};

// ---- photo corridor --------------------------------------------------------------------------------------------------
export const CORRIDOR_SPACING = 600; // depth between photos, in px
export const CORRIDOR_LEAD = 1.4; // steps of corridor before the first photo, for the title (was 2: half a screen of the title alone)
export const CORRIDOR_PX_PER_STEP = { laptop: 380, phone: 300 }; // page scroll per photo (laptop was 560, then 420; phone 400, then 380: a shorter home page)

// ---- expanding photo -------------------------------------------------------------------------------------------------
// laptops: the photo that opens up to the full screen (ScrollExpand) follows the scroll, but never opens faster than this (the same idea as
// DIVE_PACE): a hard flick used to throw it open in ~0.6 s. To try another tempo without a rebuild: ?expandsecs=2 (kept for the session).
export const EXPAND_PACE = {
  minSecs: tune('expandsecs', 1.4), // the whole opening takes at least this many seconds
  hurry: 3, // the page already past the opening (in the hold): faster, by this much for every `hurryPer` screens it has gone on
  hurryPer: 0.4,
  slack: 0.2, // screens of the hold the page may be ahead before it hurries (the next section comes over the photo only later)
};
export const EXPAND_PHONE = {
  dist: 0.8, // screens of scrolling the expansion takes on a phone: the picture follows the scroll (the finger)
  hold: 0.3, // screens the open photo stays pinned afterwards (about one swipe)
};
export const EXPAND_PHONE_BOX_WIDTH = 0.74; // phone start square: share of the width (also capped at half the visible height)

// ---- the cat's eye (where the dive zooms to) when the hero has not measured it yet ---------------------------------------
export const EYE_FALLBACK = {
  laptop: { ox: 37, oy: 48, w: 0 },
  phone: { ox: 40, oy: 40, w: 0 },
};

// ---- hero opening sequence -------------------------------------------------------------------------------------------
export const HERO = {
  maxWait: 1800, // ms: never wait longer than this for the web font and the photo
  fitWidth: 0.94, // the name spans this share of the screen width ...
  fitHeight: 0.12, // ... but is never taller than this share of the hero
  photoFallback: { w: 2000, h: 1334 }, // px, when the photo does not say its own size
  // Where the cat sits, as fractions of the photo: the left eye, and the middle between both eyes
  eye: { x: 0.371, y: 0.442, mid: 0.46 },
  eyeAtHeight: 0.4, // the vertical crop puts the eyes at this share of the hero's height
  eyeWidth: 0.075, // the eye is about this share of the photo's width
  navRise: 14, // px the menu pill settles down while it fades in after the intro
  railRise: 14, // px the keyword rail rises while fading in
  mediaZoom: 1.18, // the photo settles from this scale
  timeline: {
    zoom: 2.8,
    chars: { at: 0.05, dur: 1.1, stagger: 0.04 },
    rail: { at: 0.45, dur: 0.9 },
    nav: { at: 0.15, dur: 1.3, ease: 'power2.out' }, // the menu pill starts at once and settles softly: it fades in and comes down a little (navRise), no sudden appearance
  },
};

// ---- photo corridor: camera ----------------------------------------------------------------------
export const CORRIDOR = {
  endAfter: -0.25, // the corridor ends this many steps after `items`: the last card is well past the camera before the next photo comes up out of the corridor
  gate: [-1.3, -0.6], // the photos fade in while the title is still leaving (they used to wait until it was gone: an empty stretch)
  intro: { fadeStart: 0.2, fadeEnd: -0.7, grow: 1.5, scale: 0.5 }, // the title fades from -LEAD + fadeStart to fadeEnd, in steps
  // phones: tall, narrow photos that alternate sides; the one nearest the camera grows huge and runs off the edge of the
  // screen while the next one stands small on the other side
  dolly: {
    laptop: { maxWidth: 440, height: 0.46, spread: 1.75, scatter: 0.12, revealRange: 3, passRange: 0.35, passHold: 0 },
    phone: { width: 0.5, height: 0.3, aspectRatio: 0.56, perspective: 900, spread: 0.52, scatter: 0.05, revealRange: 3.6, passRange: 0.8, passHold: 0.15 },
  },
};

// ---- scroll stack (the "Before you decide" steps: cards that arrive over each other) -----------------------------------------
export const SCROLL_STACK = {
  variant: 'stack' as const, // 'stack' | 'deck' | 'fade' | 'flip' | 'zoom' | 'reveal': 'stack' slides each card up from the bottom over the last ('reveal' opens it in place with a clip-path, which looks like it morphs)
  scrollLength: 0.7, // screens of scrolling given to each card (was 1: a shorter home page)
  peek: 26, // px a covered card slides up so its edge shows above the next one
  scaleStep: 0.07, // how much a covered card shrinks per step
  blur: 3, // px, covered cards
  dim: 0.3, // how far covered cards darken
  smooth: 0.16, // 0 = follows the scroll exactly, 1 = very loose
  depth: 3, // covered cards kept painted behind the front one
  borderRadius: 18, // px
  perspective: 1400, // px, for the turning variants
};

// ---- line reveal (headings and paragraphs: each line rises out of a mask as it scrolls into view) -------------------------
export const LINE_REVEAL = {
  start: 'top 88%', // the line starts when the text is this far up the screen
  duration: 1.1, // s
  stagger: 0.09, // s between lines
  ease: 'house', // the site's signature curve (HOUSE_EASE below, registered by scripts/house-ease.ts)
  char: { stagger: 0.018, duration: 1.0 }, // a big title (data-char-reveal): letters rise one after another instead of lines
};

// ---- preloader (every real load of the home page: a counter, a frame of cycling photos that opens to the hero) --------
export const PRELOADER = {
  words: ['Bengal', 'Rosettes', 'Champion', 'Family', 'Home'], // the line that changes while it counts
  waitMax: 2.5, // s the longest it waits (dark) for the fonts and the first photos before it shows itself anyway
  fadeIn: 0.9, // s the cover takes to clear and the words and the frame take to come in, before the count starts
  fadeInStagger: 0.1, // s between those coming in (brand, frame, word, count)
  fadeInAt: 0.25, // s before the first of them starts
  blur: 6, // px of blur the brand clears from while it comes in
  count: 2.4, // s the counter takes; it is shared evenly by the words, each with its own photo (so each stays count / words.length s)
  exit: { dur: 0.6, stagger: 0.08, rise: 24, openAt: 0.3 }, // the words leave upwards one by one; the frame starts opening openAt s into it
  open: 1.2, // s the frame takes to grow to the full screen
  fade: 0.7, // s the preloader takes to melt away over the hero
  photo: { fade: 0.45, zoom: 1.12, zoomTime: 1.1 }, // s of a photo's cross-fade; the scale each starts at and the s it takes to settle
  frame: { width: 240, height: 300 }, // px, the small frame
};

// ---- shrink intro (a pinned hero scrubbed by the scroll: the headline leaves, the photo shrinks to a tile, the photos drift) ---
// After the Codegrid "Waabi Scroll Animation". The pinned part is `length` screens long; the other numbers are places on it (0..1).
export const SHRINK_INTRO = {
  length: 1.5, // screens of scrolling the pinned part takes
  overlap: 0.5, // screens of the pinned part during which the next section is already rising under it
  headerEnd: 0.25, // the headline has left the screen by here
  shrink: [0.2, 0.8], // the photo shrinks to its tile between these
  tile: { wide: 150, tablet: 240, narrow: 100 }, // px, the side of the tile
  radius: 10, // px, the rounding the tile ends with
  scrub: 0.5, // seconds the picture takes to catch up with the scroll
  // the four columns of photos: where each starts and ends (px), so they drift at different speeds. They end above the top of the screen: the
  // section is held still while they drift, and the next one only comes in once they have gone.
  columns: [
    { x: 0, from: 1000, to: -950 },
    { x: -225, from: 500, to: -850 },
    { x: 225, from: 500, to: -850 },
    { x: 0, from: 1000, to: -950 },
  ],
};


// ---- awards list (the awards as a spotlight: the counter goes down, the photos go up, the names roll, the words of the front one change) ---
// After the Codegrid "PrototypeStudio Scroll Animation". The pinned part is `length` screens long.
export const LUXURY_ROSETTES_LIST = {
  length: 5, // screens: only the first guess, the script then makes the track as long as the photos travel
  dim: 0.35, // opacity of a photo that is not the one at the middle of the screen
  detailFade: 2.2, // how fast the words of an award fade as the list moves on from it (higher = faster)
  detailShift: 24, // px the words of an award travel while they come in and go out
  scrub: true, // the picture is where the scroll is: no catching up of its own (the page's scroll is already smoothed)
  enterAt: 'top 70%', // when the section is this far up the screen everything arrives
};

// ---- FAQ chat (each question and answer is a bubble: a dot with typing dots that opens into the message) --------------
export const FAQ_CHAT = {
  dot: 56, // px: the size of the bubble while it is still a dot
  popAt: 'top 88%', // the dot pops in when the bubble is this far up the screen
  openAt: 'top 78%', // and opens into the message here
  pop: 0.35, // s
  fade: 0.2, // s the typing dots take to fade
  widen: 0.5, // s the bubble takes to widen
  heighten: 0.45, // s and to grow tall
  text: 0.35, // s each paragraph takes to appear
  textStagger: 0.08,
};

// ---- nav pill ---------------------------------------------------------------------------------------------------------
export const NAV_SCROLLED_AT = 40; // px of scrolling after which the glass gets stronger

// ---- Luxury Rosettes spiral (the intro of the awards page: photos ride a spiral ribbon, then fly into a grid, then stripes cover the screen) ----
export const LUXURY_ROSETTES_SPIRAL = {
  spinScreens: 7, // screens of scrolling the opening takes (the photos fall, the spiral rises and leaves, then the grid is laid)
  // the opening comes in by itself, before any scrolling, and calmly: the words appear almost in their place and drift the last bit, then the first
  // photos come up and settle where `fallRest` (0..1 of the fall) has them; the scroll goes on from there. (The words used to fly in across the
  // whole screen and the photos to drop from outside it, in 0.7 s: too hard for this page.)
  wordsSecs: 2.4,
  wordsDrift: 0.07, // how far the words drift, in screen widths
  photosDelay: 0.7, // s after the words
  photosSecs: 2.8,
  photosFade: 1.4,
  photosFrom: 0.62, // where the photos start, as a share of `fallRest`: already open and near their place
  fallRest: 0.27, // the first ones stand over the words then, clear of the small line
  exitScreens: 1.5, // screens the stripes take to cover the scene
  hover: 1.12, // how much a photo grows under the mouse
  grid: [0, 1, 4, 2, 7, 6], // which of the photos (counted from 0) land in the grid at the end
  stripes: 5, // stripes that cover the scene at the end
};

// ---- spin shutter (the kittens on a tilted ring in 3D that turns, with depth of field; one WebGL2 draw call, no libraries) -------
// After the React Bits "Spin Shutter". Sizes are fractions of the ring (see scripts/spin-shutter.ts).
export const SPIN_SHUTTER = {
  count: 0, // cards on the ring; 0 = one for each photo, so no photo is on it twice (a higher number repeats them)
  startIndex: 0, // the card that is in front at the start
  aspect: 0.8, // width / height of a card
  size: 0.47, // height of a card, in ring radii
  radius: 14, // px of the rounded corners on the front card (the others in proportion)
  tilt: 28, // degrees the ring leans towards you
  roll: -7, // degrees the whole ring is turned in the plane of the screen
  distance: 3.4, // how far the camera is, in ring radii (higher = flatter)
  scale: 1, // how much of the room the ring fills
  sizeTall: 0.62, // the same two for a tall screen (phone, tablet upright): bigger cards, the ring leans more
  tiltTall: 58,
  stretch: 2.2, // the most the ring is stretched sideways to fill a wide screen (1 = never)
  cluster: 1, // cards in a group (1 = evenly spread)
  spread: 0.6, // how tight the cards of a group stand (cluster > 1)
  speed: 1.2, // turns per minute (negative = the other way)
  aperture: 0.45, // depth of field: how soft the cards away from the focus are
  haze: 0.3, // how far the far cards fade into the background
  shadow: 0.35,
  intro: true, // the cards open out of the first one
  pauseOnHover: false, // the ring keeps turning under the pointer (the focus and the caption still follow it)
  draggable: false, // false: nothing stops or turns the ring by hand
  selectable: false, // false: a click or the keys do not pick a card (the pointer only focuses it)
  touch: true, // ...but on a touch screen a finger does both: a swipe sideways turns the ring, a tap brings a photo to the front (up and down stays the page's scroll)
  touchRest: 6, // s a tapped photo stays in front before the ring turns on
  wheel: false, // a wheel turns the ring (and then the page does not scroll over it): left off
  captions: true,
  dpr: 2, // top device pixel ratio
} as const;

// ---- the kitten photos on the "Available kittens" page: cut to the spots of the home page (scripts/spots.ts) ----
// Each photo starts as a small spot in the middle of its frame (zoomed in) and the spot grows to its full size as the photo comes up the screen.
export const KITTEN_EXPAND = {
  startWidth: 42, // % of the spot's full width at the start (the same window as ScrollExpand)
  startHeight: 58,
  mediaZoom: 1.35, // the picture inside is this much bigger at the start
  from: 0.95, // it starts opening when the frame's top is this far down the screen (0 = top, 1 = bottom)
  to: 0.5, // and is fully open when the frame's middle is this far down it
} as const;

// ---- close-to (words that pull together while a picture opens between two lines; after the 71three "Close to the work") ----
// The END state is the CSS of the section (the words close together, the picture open); these are where it starts and when it plays.
export const CLOSE_TO = {
  desktop: { gapFrom: 20, start: 'top center+=20%', scrub: 0.5, mediaAt: 0.7 }, // gapFrom in vw: the words start this far apart
  tablet: { gapFrom: 14, start: 'top 75%', scrub: 0.8, mediaAt: 0.6 },
  phone: { gapFrom: 25, start: 'top 82%', scrub: 1, mediaAt: 0.5 },
  gapDuration: 1.5, // the words' move, against a picture that opens in 1
  gapEase: 'power2.inOut',
} as const;

// ---- the contact form (the Email row of the contact screen; components/ContactModal.astro) ----
// `endpoint`: where the form is posted (a form service, e.g. Formspree / Netlify Forms / the mail service the breeder chooses). While it is empty
// the form does not pretend to send: it opens the visitor's own mail app with the message written in it.
export const CONTACT_FORM = {
  endpoint: '/', // Netlify Forms takes a post to the site itself (empty: the visitor's mail app opens instead)
  to: 'luxuryrosettes@yahoo.com', // where the mail-app fallback addresses the message
  subject: 'Message from the website',
  sentFor: 6, // s the "Thank you" line stays after a message is sent
} as const;

// ---- one signature curve for every reveal of the site, and the About page's opening (a statement, photos arriving around it; scripts/about-hero.ts) ----
export const HOUSE_EASE = { name: 'house', curve: 'M0,0 C0.625,0.05 0,1 1,1' }; // slow start, hard pick-up, long settle
export const ABOUT_HERO = {
  delay: 0.25, // s after the page is there
  title: { duration: 1.1, stagger: 0.02 }, // s a letter takes to rise / s between letters
  photos: { duration: 0.9, stagger: 0.08, from: 0.6 }, // s a photo takes / s between photos / s into the intro the first one starts
  slide: 64, // px a photo slides in from its side
  drift: { lo: 60, hi: 160, phoneLo: 24, phoneHi: 70 }, // px a photo rises while the screen scrolls away: the smallest and the biggest one
  copyDrift: 40, // px the statement rises: less than the photos, so they seem to be in front of it
  scrub: 0.55,
  mouse: 14, // px a photo leans towards the pointer (times its own weight)
} as const;


