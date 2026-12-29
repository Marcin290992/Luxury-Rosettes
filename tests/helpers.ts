import type { Browser, BrowserContextOptions, Page } from '@playwright/test';

export type Size = [width: number, height: number];
export const PAGES = ['/', '/our-cats/', '/available-kittens/', '/awards/', '/gallery/', '/about/', '/privacy/'];
export const TOUCH: Size[] = [[320, 568], [360, 800], [390, 844], [430, 932], [844, 390], [768, 1024], [1024, 1366], [1024, 768]];
export const LOW_PHONES: Size[] = [[360, 560], [360, 640], [375, 553], [375, 667], [390, 664]];
export const MOUSE: Size[] = [[1366, 768], [1440, 900], [1920, 1080], [2560, 1440]];

export const isTouch = ([w, h]: Size) => [...TOUCH, ...LOW_PHONES].some(([a, b]) => a === w && b === h);
export const slug = (path: string) => path.replaceAll('/', '') || 'home';
export const shot = (project: string, name: string) => `test-results/shots/${project}/${name}.png`;

/** A page of the given size (a finger on the phone and tablet sizes) that collects what goes wrong on it. */
export async function open(browser: Browser, path: string, size: Size, more: BrowserContextOptions = {}) {
  const touch = isTouch(size);
  const context = await browser.newContext({ viewport: { width: size[0], height: size[1] }, hasTouch: touch, isMobile: touch, ...more });
  // the visitor counter: the tests are not visitors, and it answers only on the real domain (an error in the console anywhere else)
  await context.route(/cloudflareinsights\.com/, (route) => route.fulfill({ status: 200, contentType: 'text/javascript', body: '' }));
  const page = await context.newPage();
  const errors: string[] = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(path, { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  if (path === '/') await page.waitForFunction(() => !document.documentElement.classList.contains('preloading'), undefined, { timeout: 20_000 });
  await page.waitForTimeout(1500); // the scenes are built and the openings have played
  return { page, errors };
}

/** Where the page scrolls: the box on a touch screen, else the document (scripts/scroller.ts). Returns the furthest position. */
export const scrollTo = (page: Page, where: number | { share: number }) =>
  page.evaluate((to) => {
    const box = matchMedia('(pointer: coarse)').matches ? document.querySelector<HTMLElement>('#scroll-root')! : document.documentElement;
    const max = box.scrollHeight - box.clientHeight;
    box.scrollTop = typeof to === 'number' ? to : max * to.share;
    return max;
  }, where);

/** How far the page is wider than the screen, in px. On a touch screen the document never scrolls, so the box is measured as well. */
export const overflow = (page: Page, width: number) =>
  page.evaluate((w) => {
    const box = document.querySelector<HTMLElement>('#scroll-root');
    const inner = box && getComputedStyle(box).display !== 'contents' ? box.scrollWidth : 0;
    return Math.max(document.documentElement.scrollWidth, inner, window.innerWidth) - w;
  }, width);

/** Brings the home page to story step 01, 02 or 03 (`step` 0..2), at rest. The numbers are those of scripts/settings.ts. */
export async function toStoryStep(page: Page, step: number) {
  // first into the story: the dive plays at its own tempo, and the glide that settles it must be over
  const at = await page.evaluate((k) => {
    const story = document.getElementById('story')!;
    const box = matchMedia('(pointer: coarse)').matches ? document.querySelector<HTMLElement>('#scroll-root')! : document.documentElement;
    const top = (el: Element) => el.getBoundingClientRect().top + box.scrollTop;
    if ('mobile' in story.dataset) {
      const heroBox = document.getElementById('hero')!.parentElement!;
      const start = top(heroBox) + heroBox.offsetHeight - document.getElementById('hero')!.offsetHeight;
      const storyBox = story.parentElement!;
      const end = top(storyBox) + storyBox.offsetHeight - box.clientHeight;
      return start + ([0.02, 1.9, 3.85][k] / 3.95) * (end - start); // STAGE_PHONE: gap 1.9, settled 1.9, endPad 0.15
    }
    return [3.1, 5.6, 8.1][k] * 460; // laptops: the rests between FIRST_STEP and HOLD_END, PX_PER_SEC
  }, step);
  await scrollTo(page, at);
  await page.waitForTimeout(3500);
}
