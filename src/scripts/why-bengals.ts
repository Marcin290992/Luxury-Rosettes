// The Why Bengals chapter: the pinned opening (two tiles, the word BENGALS, the stripes), the heading and the scenes. Markup and styles: WhyBengals.astro.
  import gsap from 'gsap';
  import { ScrollTrigger } from 'gsap/ScrollTrigger';
  import { mount } from './lifecycle';
  import { isAndroid } from './android';
  import { knockCanvas } from './knock-canvas';
  import { lightMac } from './mac';
  import { drawStripes } from './stripes';
  import { KITTEN_EXPAND as K } from './settings';
  import { fadeWhenLate, warmPhotos } from './warm-photos';

  gsap.registerPlugin(ScrollTrigger);

  mount(() => {
    const mm = gsap.matchMedia();
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      const section = document.getElementById('why-bengals')!;
      const track = section.querySelector<HTMLElement>('.why-track')!;
      const stage = section.querySelector<HTMLElement>('.why-stage')!;
      const img = section.querySelector<HTMLElement>('.why-img')!;

      section.dataset.live = '';

      // the corridor's photos and the face after them are ready before they are reached (Android draws the face on a canvas of its own)
      const face = img.querySelector<HTMLImageElement>('img')!;
      const stopWarm = warmPhotos([...document.querySelectorAll<HTMLImageElement>('.cor img'), face]);
      const stopFade = isAndroid ? null : fadeWhenLate(face);

      const H = () => stage.clientHeight;
      const W = () => window.innerWidth;

      // A sticky stage inside a tall track: the scroll position scrubs the timeline (no GSAP pin: on touch screens it
      // would switch the stage to position:fixed on the main thread and jitter).
      const tl = gsap.timeline({
        defaults: { ease: 'none' },
        // refreshPriority: this chapter is far down the page, below pins that are made later (the stage, the cats row). A lower
        // priority makes it measure itself after them, so their spacers are counted in its start and end.
        scrollTrigger: { trigger: track, start: 'top top', end: 'bottom bottom', scrub: 1, invalidateOnRefresh: true, refreshPriority: -1 },
      });

      // After the corridor the photo arrives like the corridor's own photos: it only comes up out of the depth (see 0. below) and ends on the
      // whole screen, in one movement. (It used to stop as a smaller picture and grow in a second step, which was not smooth and took a lot of
      // scrolling.)
      const compact = window.innerWidth < 1024;
      const direct = !!document.querySelector('.cor[data-pinned]');

      // 1. the photo grows to fill the whole screen (the width and height are animated, so it re-crops instead of stretching)
      if (direct) {
        gsap.set(img, { width: '100vw', height: '100lvh' });
        if (!compact) section.dataset.wide = ''; // a laptop: the card stands in the corner, the face stays clear
      }
      else tl.to(img, { width: () => stage.clientWidth, height: () => stage.clientHeight, duration: 1.4, ease: 'power2.inOut' }, 0);
      // 2. the paper closes in around the word: the letters start so big that the whole screen is inside them, then shrink
      //    to the width of the screen, so the photo ends up only in the letters.
      //    The word is placed at the centre of the stage and scaled around that centre by hand (a matrix on the <g>): GSAP's own
      //    transform origin needs a bounding box, and elements inside a <mask> have none, so it scaled from the corner.
      const knockSvg = section.querySelector<SVGElement>('.why-knock')!;
      const word = knockSvg.querySelector<SVGGElement>('.why-knock-word')!;
      const text = knockSvg.querySelector<SVGTextElement>('.why-knock-text')!;
      const zoom = { s: 8 };
      // A Mac: the same sheet on a canvas. The SVG mask was painted anew over the whole Retina screen on every frame of the zoom (mac.ts)
      const light = lightMac();
      const sheet = light ? knockCanvas(knockSvg, text) : null;
      const knock = sheet?.canvas ?? knockSvg;
      const place = () => {
        if (sheet) return sheet.draw(zoom.s);
        const cx = stage.clientWidth / 2;
        const cy = stage.clientHeight / 2;
        text.setAttribute('x', String(cx));
        text.setAttribute('y', String(cy));
        word.setAttribute('transform', `translate(${cx * (1 - zoom.s)} ${cy * (1 - zoom.s)}) scale(${zoom.s})`);
      };
      place();
      ScrollTrigger.addEventListener('refresh', place); // sizes can change; the centre is read again each time

      gsap.set(knock, { opacity: 0 });
      if (!isAndroid) gsap.set(img, { willChange: 'transform, opacity' }); // the photo with its masks is painted once and only scaled, not painted on every frame
      // ...and the closed menu bar has no blur while this chapter is under it (the plain bar of the WebGL pages, see .plain-glass in NavPill.astro)
      const bar = light ? document.getElementById('main-nav') : null;
      if (bar)
        ScrollTrigger.create({
          trigger: section,
          start: 'top top',
          end: 'bottom top',
          refreshPriority: -1,
          onToggle: (self) => bar.classList.toggle('plain-glass', self.isActive),
        });

      // 3. the stripes. When the word has settled, five stripes in the colour of the dark page rise from the bottom one after another
      //    and cover it, like the stripes of the awards page, and the heading of the dark page rises on top of them. They are the scroll
      //    position: scrub back and they go down again.
      const copy = section.querySelector<HTMLElement>('.why-copy')!;
      // The heading of the dark page lives on the pinned stage while the script runs: it rises into its lines in place, on the dark screen the stripes
      // have just closed (it does not scroll in from below). It goes back to .why-more when the script is reverted.
      const more0 = section.querySelector<HTMLElement>('.why-more')!;
      stage.appendChild(copy);
      // Phones and tablets: the first scene (photo, statement, caption) lives on the pinned stage too, right under the heading, and appears
      // there in place (no sliding up from the bottom, no gap). The following scenes scroll as usual. It goes back to .why-more on revert.
      const firstScene = compact ? more0.querySelector<HTMLElement>('.why-scene') : null;
      if (firstScene) stage.appendChild(firstScene);
      // The first scene ends above the bottom of the pinned screen. The scenes after it are pulled up by that empty rest, so the first gap is as large as the
      // next ones. Measured, not set in CSS: it depends on the height of the screen and on how many lines the statement takes.
      const closeGap = () => {
        // (the scenes that scroll have padding below them, the first one has none: half of it is left here, the drift of the second photo makes up the rest)
        const air = parseFloat(getComputedStyle(more0.querySelector('.why-scene')!).paddingBottom) / 2;
        const rest = firstScene && window.innerWidth < 1024 ? H() - (firstScene.offsetTop + firstScene.offsetHeight) - air : 0;
        more0.style.marginTop = rest > 0 ? `${-Math.round(rest)}px` : '';
      };
      closeGap();
      ScrollTrigger.addEventListener('refreshInit', closeGap);
      const eyebrow = copy.querySelector<HTMLElement>('.eyebrow')!;
      const headLines = gsap.utils.toArray<HTMLElement>('.why-line > span', copy);
      const stripes = gsap.utils.toArray<HTMLElement>('.why-stripes > div', stage);
      const cover = { p: 0 }; // 0 = no stripe, 1 = all of them closed

      gsap.set(eyebrow, { autoAlpha: 0, y: 12 });
      gsap.set(headLines, { yPercent: 115, autoAlpha: 0 }); // each line waits below its own window

      // the curiosity rises over the full photo, stands, and leaves before the paper closes in
      const fact = section.querySelector<HTMLElement>('.why-fact > .fact-card')!;
      const factAt = direct ? 0 : 1.1;
      let rise = 0; // where the chapter begins in the timeline, after the photo has come up out of the corridor
      // The card arrives by itself, in its own time, the moment the photo fills the screen. (Tied to the scroll, one turn of the wheel made the words jump
      // in, and a slow scroll left them half faded.) The words only fade, one after the other: moving inside the moving card they were not calm.
      // (0.001, not 0: painted before they are seen, so the first time costs no frames either)
      const words = Array.from(fact.children);
      const arriveFact = gsap
        .timeline({ paused: true })
        .fromTo(fact, { opacity: 0.001 }, { opacity: 1, duration: 1, ease: 'sine.inOut' }, 0)
        .fromTo(fact, { y: 24 }, { y: 0, duration: 1.4, ease: 'power2.out', force3D: true }, 0)
        .fromTo(words, { opacity: 0.001 }, { opacity: 1, duration: 1.1, stagger: 0.25, ease: 'sine.inOut' }, 0.35);
      ScrollTrigger.create({
        trigger: track,
        start: () => `top+=${Math.round(direct ? H() : ((track.offsetHeight - H()) * 1.4) / tl.duration())} top`,
        end: 'bottom top',
        invalidateOnRefresh: true,
        refreshPriority: -1,
        onEnter: () => arriveFact.timeScale(1).play(),
        onLeaveBack: () => arriveFact.timeScale(3).reverse(), // the photo is about to shrink: the card is gone quickly
      });
      // it leaves with the scroll, before the paper closes in: the box around the card fades, so the two never pull at the same element
      tl.to({}, { duration: 1.85 }, factAt);
      tl.to(fact.parentElement!, { autoAlpha: 0, y: -24, duration: 0.75, ease: 'sine.inOut', force3D: true });
      tl.to(knock, { opacity: 1, duration: 0.6 }, '>');
      tl.to(zoom, { s: 1, duration: 1.5, ease: 'power3.inOut', onUpdate: place, immediateRender: false }, '<');
      tl.to({}, { duration: 0.4 }); // a beat on the finished word
      tl.addLabel('cover');
      tl.to(cover, { p: 1, duration: 2, onUpdate: () => drawStripes(stripes, cover.p) }, 'cover');
      // 0. before all that, on the home page: the photo comes up out of the end of the corridor, from deep in it, while the paper fades
      //    in over its last card. It takes the first screen of this track (the track is a screen longer for it). The last card of the corridor has
      //    left by then (CORRIDOR.endAfter), so the two never stand over each other.
      if (document.querySelector('.cor[data-pinned]')) {
        const screens = Number(getComputedStyle(track).getPropertyValue('--screens')) || 6;
        rise = tl.duration() / (screens - 2);
        tl.shiftChildren(rise, true);
        // Tied straight to the scroll, without the catching up of `tl`: scrolling back fast, the stage had already left the top of the screen
        // while the photo was still there, and it was seen sliding down cut in half. Now it goes back into the corridor the way it came.
        // on a phone and a tablet the last card grows huge and takes longer to run off the screen: the paper closes over it first,
        // and only then does the photo come
        const wait = compact ? 0.24 : 0;
        gsap
          .timeline({ scrollTrigger: { trigger: track, start: 'top top', end: () => `+=${H()}`, scrub: true, invalidateOnRefresh: true, refreshPriority: -1 } })
          // (only the size: corners that went from round to square made the browser paint the whole photo anew on every frame, and on Android they blinked)
          .fromTo(img, { scale: 0.6 }, { scale: 1, duration: 1 - wait, ease: 'sine.out' }, wait)
          // calm: the last card has gone (Corridor.astro: the overlap), then the photo comes through softly, from not much smaller than full
          // (not quite 0: a layer at 0 is not painted until it is shown, and that work fell on the very frames in which the photo came in)
          .fromTo(img, isAndroid ? { autoAlpha: 0 } : { opacity: 0.001 }, { ...(isAndroid ? { autoAlpha: 1 } : { opacity: 1 }), duration: 0.55 - wait / 2, ease: 'sine.out' }, wait)
          .fromTo(stage, { '--veil': 0 }, { '--veil': 1, duration: compact ? 0.3 : 0.5, ease: 'sine.inOut' }, compact ? 0.05 : 0.1)
          .to({}, { duration: 0.25 }, 0.75); // (as long as the longest tween with `direct`, so nothing changes there)
      }

      // The pinned chapter ends on the heading over the dark stripes, and the scenes that follow are pulled up into its last stretch (see
      // .why-more: a negative margin), so the first photo is already rising while the heading arrives.
      const more = section.querySelector<HTMLElement>('.why-more')!;
      const pullUp = -parseFloat(getComputedStyle(more).marginTop) || 0;
      const scrollLen = Math.max(1, track.offsetHeight - stage.clientHeight);
      const share = Math.min(0.6, pullUp / scrollLen);
      // the heading rises into its lines once the stripes have closed (scrubbed with the scroll, so scrolling back puts it away again)
      // It arrives slowly, as the next sentence of a story, not as a slam: a moment of the closed dark screen first, then the small line, then the
      // two words one after the other, each rising and fading in over a long stretch of scrolling.
      tl.fromTo(eyebrow, { autoAlpha: 0, y: 12 }, { autoAlpha: 1, y: 0, duration: 0.8, ease: 'power2.out', immediateRender: false }, 'cover+=1.7');
      tl.fromTo(headLines, { yPercent: 115, autoAlpha: 0 }, { yPercent: 0, autoAlpha: 1, duration: 1.5, stagger: 0.35, ease: 'power2.out', immediateRender: false }, 'cover+=1.8');
      // The first scene rises while the heading is still arriving (it used to wait for a whole beat after it: about a screen of the heading
      // alone on the dark page). Only the stripes must be closed before the block of scenes comes over the stage, so the timeline gets
      // just enough tail for that.
      const tail = () => {
        const need = ((tl.labels.cover ?? 0) + 2) / (1 - share);
        if (need > tl.duration()) tl.to({}, { duration: need - tl.duration() });
      };
      tail();

      // 4. the long scroll. Each scene is a photo cut to the shape of a spot of the coat, beside one trait. The spot grows
      //    from a small spot in the middle of its frame to its full size as the scene arrives (as on the Available kittens page); the spot drifts against the page while it passes
      //    (each at its own speed, a little turned) and the picture inside drifts the other way; a thin ring around it turns
      //    slowly the opposite way, like the outline of a rosette; the statement rises in word by word, its gold line draws and the caption fades in.
      const CLOSED = 'inset(0% 100% 0% 0%)';
      const OPEN = 'inset(0% 0% 0% 0%)';
      // both ends in full (fromTo): the browser shortens "inset(0% 44% 0% 44%)" to "inset(0% 44%)" when GSAP reads it back,
      // and the two strings would then no longer line up value by value
      // (closed to nothing: a photo that has only just entered at the bottom of the screen must not show even a sliver)
      const scenes = gsap.utils.toArray<HTMLElement>('.why-scene', section);
      const grownPaths: SVGPathElement[] = [];
      scenes.forEach((scene) => {
        const spot = scene.querySelector<HTMLElement>('.why-spot')!;
        const fig = scene.querySelector<HTMLElement>('.why-fig')!;
        const ring = scene.querySelector<SVGElement>('.why-ring')!;
        const pic = fig.querySelector<HTMLElement>('img')!;
        const words = gsap.utils.toArray<HTMLElement>('.why-statement .w > span', scene);
        const by = scene.querySelector<HTMLElement>('.why-by')!;
        const line = scene.querySelector<HTMLElement>('.trait-line')!;
        const speed = Number(spot.dataset.speed) || 1;
        const tilt = Number(spot.dataset.tilt) || 0;
        // refreshPriority: see the main timeline above; these also sit below the pins that are made later
        const through = { trigger: scene, start: 'top bottom', end: 'bottom top', scrub: true, invalidateOnRefresh: true, refreshPriority: -1 };
        const arrive = { trigger: scene.querySelector('.why-text'), start: 'top 85%', toggleActions: 'play none none reverse', refreshPriority: -1 };

        gsap.set(spot, { rotation: tilt });
        gsap.set(pic, { scale: 1.3 * K.mediaZoom }); // zoomed in while the spot is small; it settles to 1.3 as the spot opens
        gsap.set(ring, { autoAlpha: 0 });
        gsap.set(words, { yPercent: 115 }); // each word waits below its own window
        gsap.set(by, { autoAlpha: 0, y: 16 });
        gsap.set(line, { clipPath: CLOSED });

        // The photo appears as on the Available kittens page: the spot starts as a small spot in the middle of its frame and grows to its full
        // size (the thin ring round it with it). `grow.p` runs 0..1 and is eased by the tween that drives it.
        const shape = scene.querySelector<HTMLElement>('.why-shape')!;
        const clipPath = document.querySelector<SVGPathElement>(`#${shape.dataset.clip} path`);
        const ringPath = scene.querySelector<SVGPathElement>('.why-ring path');
        if (clipPath) grownPaths.push(clipPath);
        if (ringPath) grownPaths.push(ringPath);
        const grow = { p: scene === firstScene ? 1 : 0 };
        const applyGrow = () => {
          const sx = (K.startWidth + (100 - K.startWidth) * grow.p) / 100;
          const sy = (K.startHeight + (100 - K.startHeight) * grow.p) / 100;
          const t = `translate(0.5 0.5) scale(${sx.toFixed(4)} ${sy.toFixed(4)}) translate(-0.5 -0.5)`;
          clipPath?.setAttribute('transform', t);
          ringPath?.setAttribute('transform', t);
        };
        applyGrow();

        if (scene === firstScene) {
          // on the pinned stage: it opens in place, after the heading, as part of the main timeline
          // Scaling the figure itself keeps the entrance smooth even where animated SVG clip paths are not repainted reliably.
          gsap.set(fig, { autoAlpha: 0, scale: 0.06, transformOrigin: '50% 50%' });
          gsap.set(ring, { scale: 0.06, transformOrigin: '50% 50%' });
          // the photo starts opening while the heading is still rising (cover+1.8 .. about cover+3.6), not after it: it used to wait for the
          // whole heading, and the screen under it stayed empty for a long stretch of swiping
          tl.addLabel('photo', (tl.labels.cover ?? 0) + 2.1);
          // ease-out: it is visibly there at once and settles slowly into its size (inOut left a dot under the heading for a while)
          tl.to(fig, { autoAlpha: 1, scale: 1, duration: 1.6, ease: 'power3.out' }, 'photo');
          tl.fromTo(pic, { scale: 1.3 * K.mediaZoom, yPercent: -6 }, { scale: 1.1, yPercent: 3, duration: 1.8, ease: 'power2.out', immediateRender: false }, 'photo');
          tl.to(ring, { autoAlpha: 1, scale: 1, duration: 1.6, ease: 'power3.out' }, 'photo');
          tl.to(words, { yPercent: 0, duration: 1, stagger: 0.05, ease: 'power3.out' }, 'photo+=0.7');
          tl.to(line, { clipPath: OPEN, duration: 1, ease: 'power3.inOut' }, 'photo+=1.4');
          tl.to(by, { autoAlpha: 1, y: 0, duration: 0.8, ease: 'power2.out' }, 'photo+=1.6');
          tl.to({}, { duration: 0.6 }); // a beat on the finished scene before the pin lets go
          return;
        }
        const opening = { trigger: scene, start: 'top 78%', end: 'top 30%', scrub: 0.8, refreshPriority: -1 };
        gsap.fromTo(grow, { p: 0 }, { p: 1, ease: 'power2.inOut', onUpdate: applyGrow, scrollTrigger: opening });
        gsap.fromTo(pic, { scale: 1.3 * K.mediaZoom }, { scale: 1.3, ease: 'power2.inOut', scrollTrigger: opening });
        gsap.fromTo(spot, { y: () => 90 * speed }, { y: () => -90 * speed, ease: 'none', scrollTrigger: through });
        gsap.fromTo(pic, { yPercent: -9 }, { yPercent: 9, ease: 'none', scrollTrigger: through });
        gsap.fromTo(ring, { rotation: 10 }, { rotation: -10, ease: 'none', scrollTrigger: through });
        gsap.to(ring, { autoAlpha: 1, duration: 1.2, ease: 'power2.out', scrollTrigger: arrive });
        gsap.to(words, { yPercent: 0, duration: 1.1, stagger: 0.045, ease: 'power3.out', scrollTrigger: arrive });
        gsap.to(by, { autoAlpha: 1, y: 0, duration: 0.9, delay: 0.5, ease: 'power2.out', scrollTrigger: arrive });
        gsap.to(line, { clipPath: OPEN, duration: 1.1, ease: 'power3.inOut', scrollTrigger: arrive });
      });
      // The photo fills the screen after one screen of scrolling. How much of the timeline that is depends on the timeline's whole length, which is
      // known only now: everything after the photo is moved to start exactly there (moving it makes the timeline longer, so a few rounds).
      if (direct) {
        const screens = Number(getComputedStyle(track).getPropertyValue('--screens')) || 6;
        for (let i = 0; i < 12; i++) {
          const fullAt = tl.duration() / (screens - 1);
          if (Math.abs(fullAt - rise) < 0.005) break;
          tl.shiftChildren(fullAt - rise, true);
          rise = fullAt;
          tail();
        }
      }
      return () => {
        ScrollTrigger.removeEventListener('refreshInit', closeGap);
        more0.style.marginTop = '';
        if (firstScene) more0.prepend(firstScene);
        more0.prepend(copy);
        grownPaths.forEach((path) => path.removeAttribute('transform'));
        ScrollTrigger.removeEventListener('refresh', place);
        sheet?.destroy();
        stopWarm();
        stopFade?.();
        bar?.classList.remove('plain-glass');
        delete section.dataset.live;
        delete section.dataset.wide;
      };
    });
    return () => mm.revert();
  }, '#why-bengals');
