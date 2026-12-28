// The sheet of paper with a word cut out of it (Why Bengals), on a canvas instead of an SVG mask: the same picture, but only the letters are
// drawn on each frame, by the graphics card. The size, the font and the colour are read from the SVG, which stays in the page, hidden.
export function knockCanvas(svg: SVGElement, text: SVGTextElement) {
  const canvas = document.createElement('canvas');
  // the same classes and scoped-style attribute as the SVG, so the same CSS places it
  for (const { name, value } of Array.from(svg.attributes)) if (name === 'class' || name === 'aria-hidden' || name.startsWith('data-')) canvas.setAttribute(name, value);
  const ctx = canvas.getContext('2d')!;
  const word = text.textContent ?? '';
  const paper = getComputedStyle(svg.querySelector('.why-knock-paper')!).fill;
  let gone = false;
  let scale = 1;

  const draw = (s: number) => {
    scale = s;
    const box = svg.parentElement!;
    const w = box.clientWidth;
    const h = box.clientHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const pw = Math.round(w * dpr);
    const ph = Math.round(h * dpr);
    if (canvas.width !== pw || canvas.height !== ph) {
      canvas.width = pw;
      canvas.height = ph;
    }
    const style = getComputedStyle(text);
    const spacing = parseFloat(style.letterSpacing) || 0;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = 'copy';
    ctx.fillStyle = paper;
    ctx.fillRect(0, 0, pw, ph);
    ctx.globalCompositeOperation = 'destination-out';
    ctx.setTransform(dpr * s, 0, 0, dpr * s, pw / 2, ph / 2); // around the centre of the stage
    ctx.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
    // letter by letter: not every Safari has letterSpacing on a canvas
    const all = ctx.measureText(word);
    const left = -(all.width + spacing * word.length) / 2;
    const baseline = (all.fontBoundingBoxAscent - all.fontBoundingBoxDescent) / 2; // dominant-baseline: central
    for (let i = 0; i < word.length; i++) ctx.fillText(word[i], left + ctx.measureText(word.slice(0, i + 1)).width - ctx.measureText(word[i]).width + spacing * i, baseline);
  };

  svg.style.display = 'none';
  svg.after(canvas);
  void document.fonts?.ready.then(() => !gone && draw(scale)); // the word's own font may still be on its way

  return {
    canvas,
    draw,
    destroy() {
      gone = true;
      canvas.remove();
      svg.style.display = '';
    },
  };
}
