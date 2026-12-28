// A Mac with a mouse or a trackpad (not an iPad, which calls itself a Mac too). The WebGL scenes ran there at about 30 frames a second, on an M1 and
// an M5 alike, while Windows and the iPhone were smooth: at Retina density three full-screen things were drawn over each other on every frame, the
// scene, the cursor's ribbon and the blur of the menu's glass. So on a Mac all three are lighter (render-scale.ts, CursorTrail.astro, nav-pill.ts).
// To compare on a real Mac: ?gl=full draws as before, ?gl=light as now; the choice is kept for the visit. ?fps=1 shows the frames (fps-meter.ts).
const isMac = () => typeof navigator !== 'undefined' && /Mac/.test(navigator.platform) && !matchMedia('(pointer: coarse)').matches;

function wantsFull() {
  try {
    const q = new URLSearchParams(location.search).get('gl');
    if (q === 'full' || q === 'light') sessionStorage.setItem('lr-gl', q);
    return sessionStorage.getItem('lr-gl') === 'full';
  } catch {
    return false; // no storage: the default
  }
}

export const lightMac = () => isMac() && !wantsFull();

/** A page whose WebGL scene fills the screen (the gallery, the awards). */
export const hasFullScene = () => !!document.querySelector('.sp-scene, .lg-root');

/** A page with a WebGL scene that moves under the menu (those two and the kittens' ring): there the closed bar has no glass, see nav-pill.ts. */
export const hasScene = () => hasFullScene() || !!document.querySelector('.ss-stage');
