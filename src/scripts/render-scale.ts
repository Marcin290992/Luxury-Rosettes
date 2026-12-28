// How sharp the 3D canvases are drawn. Filling pixels is what costs: on a large screen (a 4K or 5K monitor) a full-screen canvas at the screen's
// own density dropped frames in the awards opening and the gallery intro. So a canvas gets a budget of pixels: enough for a 13" MacBook Air at its
// full sharpness (there nothing changes), and less on screens larger than a laptop's, where only the moving scenes draw a little softer.
export function renderScale(width: number, height: number) {
  const budget = width * height > 2_000_000 ? 4_200_000 : 5_700_000; // (of the screen in CSS pixels: above about 1920 x 1040)
  return Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(budget / Math.max(1, width * height)));
}
