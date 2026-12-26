// The corridor of photos on the home page. Markup and styles: Corridor.astro.
  import { createDolly, type Dolly } from './dolly-gallery';
  import { clamp, smoothstep as smooth } from './math';
  import { mount } from './lifecycle';
  import { onPageScroll } from './scroller';
  import { CORRIDOR_SPACING, CORRIDOR_LEAD, CORRIDOR_PX_PER_STEP, CORRIDOR as C } from './settings';


  mount(() => {
    const section = document.getElementById('corridor')!;
    const stage = section.querySelector<HTMLElement>('.cor-stage')!;
    const allTiles = Array.from(section.querySelectorAll<HTMLElement>('.cor-item'));
    const intro = section.querySelector<HTMLElement>('.cor-intro')!;
    const fill = section.querySelector<HTMLElement>('.cor-fill')!;

    const SPACING = CORRIDOR_SPACING;
    const LEAD = CORRIDOR_LEAD;
    let dolly: Dolly | undefined;
    let onScroll: (() => void) | undefined;
    let offScroll: (() => void) | undefined;

    // Plain sticky pin: the section is taller than the screen and the stage sticks while the page scrolls past.
    // The scroll position only sets the camera target; the dolly eases towards it.
    const start = (phone: boolean) => {
      const tiles = allTiles;
      const items = tiles.length;
      const PX_PER_STEP = phone ? CORRIDOR_PX_PER_STEP.phone : CORRIDOR_PX_PER_STEP.laptop;
      const END_AT = items + C.endAfter; // in steps from the first photo (the last one is in place at items - 1)
      const dollyLook = phone ? C.dolly.phone : C.dolly.laptop;
      const MIN = -LEAD * SPACING;
      const FULL = (items - 1) * SPACING;

      const travel = (END_AT + LEAD) * PX_PER_STEP;
      section.style.setProperty('--cor-travel', `${travel}px`);
      section.dataset.pinned = '';
      if (phone) section.dataset.phone = '';

      dolly = createDolly(stage, tiles, {
        // phones: the photo is as wide as the screen allows and no taller than ~half of what is visible
        itemWidth: 'width' in dollyLook
          ? Math.min(window.innerWidth * dollyLook.width, window.innerHeight * dollyLook.height)
          : Math.min(dollyLook.maxWidth, window.innerHeight * dollyLook.height),
        ...('aspectRatio' in dollyLook ? { aspectRatio: dollyLook.aspectRatio, perspective: dollyLook.perspective } : {}), // (undefined would overwrite the engine's defaults)
        spacing: SPACING,
        spread: dollyLook.spread,
        scatter: dollyLook.scatter,
        revealRange: dollyLook.revealRange, // phones: the upcoming photo is nearly solid, not a ghost
        passRange: dollyLook.passRange, // phones: the photo that has passed the camera is gone quickly ...
        passHold: dollyLook.passHold,
        lead: LEAD,
        tail: END_AT - (items - 1),
        grayscale: 0,
        // the title leaves first; only then do the photos fade in, so the two never overlap
        gate: (offset) => smooth(C.gate[0], C.gate[1], offset / SPACING),
        onFrame: (offset) => {
          const e = offset / SPACING;
          intro.style.opacity = (1 - smooth(-LEAD + C.intro.fadeStart, C.intro.fadeEnd, e)).toFixed(3);
          intro.style.transform = `scale(${(1 + clamp((e + LEAD) / C.intro.grow, 0, 1) * C.intro.scale).toFixed(3)})`;
          // the line counts the photos: full when the last one is in place
          fill.style.clipPath = `inset(0% ${((1 - clamp((offset - MIN) / (FULL - MIN), 0, 1)) * 100).toFixed(2)}% 0% 0%)`;
        },
      });

      onScroll = () => {
        const d = dolly!;
        const rect = section.getBoundingClientRect();
        const p = clamp(-rect.top / travel, 0, 1);
        d.setTarget(d.min + p * (d.max - d.min));
      };
      offScroll = onPageScroll(onScroll);
      window.addEventListener('resize', onScroll);
      onScroll();
    };

    const stop = () => {
      if (onScroll) {
        offScroll?.();
        offScroll = undefined;
        window.removeEventListener('resize', onScroll);
      }
      dolly?.destroy();
      dolly = undefined;
      onScroll = undefined;
      delete section.dataset.pinned;
      delete section.dataset.phone;
      allTiles.forEach((t) => (t.hidden = false));
      section.style.removeProperty('--cor-travel');
      [stage, intro, fill].forEach((el) => el.removeAttribute('style'));
    };

    // The corridor runs whenever motion is allowed: the full version on laptops, a portrait version on phones and tablets.
    // With reduced motion the photos simply stack.
    const motion = window.matchMedia('(prefers-reduced-motion: no-preference)');
    const wide = window.matchMedia('(min-width: 1024px)');
    let mode: 'wide' | 'phone' | null = null;
    const sync = () => {
      const next = motion.matches ? (wide.matches ? 'wide' : 'phone') : null;
      if (next === mode) return;
      stop();
      mode = next;
      if (mode) start(mode === 'phone');
    };
    motion.addEventListener('change', sync);
    wide.addEventListener('change', sync);
    sync();

    return () => {
      motion.removeEventListener('change', sync);
      wide.removeEventListener('change', sync);
      stop();
    };
  }, '#corridor');
