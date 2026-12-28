// ?fps=1: the frames a second, in the corner of the screen, for checking a real computer (?fps=0 turns it off; kept for the visit).
// "worst" is the slowest half second of the last ten.
import { lightMac } from './mac';

export function initFpsMeter() {
  try {
    const q = new URLSearchParams(location.search).get('fps');
    if (q) sessionStorage.setItem('lr-fps', q);
    if (sessionStorage.getItem('lr-fps') !== '1') return;
  } catch {
    return;
  }
  const box = document.createElement('div');
  box.id = 'lr-fps';
  box.style.cssText = 'position:fixed;left:8px;bottom:8px;z-index:3000;padding:6px 10px;background:#000;color:#0f0;font:12px/1.4 monospace;pointer-events:none;white-space:pre';
  const recent: number[] = [];
  let frames = 0;
  let since = performance.now();
  const tick = (now: number) => {
    requestAnimationFrame(tick);
    frames++;
    if (now - since < 500) return;
    const fps = Math.round((frames * 1000) / (now - since));
    frames = 0;
    since = now;
    recent.push(fps);
    if (recent.length > 20) recent.shift();
    if (!box.isConnected) document.body.append(box); // (a page change takes it away)
    const sizes = Array.from(document.querySelectorAll('canvas'), (c) => `${c.width}x${c.height}`).join(' ');
    box.textContent = `${fps} fps, worst ${Math.min(...recent)} | ${lightMac() ? 'light' : 'full'} | dpr ${devicePixelRatio}\n${sizes}`;
  };
  requestAnimationFrame(tick);
}
