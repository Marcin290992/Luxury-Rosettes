import { expect, test, type Page } from '@playwright/test';
import { LOW_PHONES, PAGES, TOUCH, isTouch, open, overflow, scrollTo, shot, slug, toStoryStep, type Size } from './helpers';

type Box = { left: number; top: number; right: number; bottom: number };
const boxes = (page: Page, parts: Record<string, string>) =>
  page.evaluate((list) => {
    const out: Record<string, Box> = {};
    for (const [name, selector] of Object.entries(list)) {
      const r = document.querySelector(selector)!.getBoundingClientRect();
      if (r.width && r.height) out[name] = { left: r.left, top: r.top, right: r.right, bottom: r.bottom };
    }
    return out;
  }, parts);
const cross = (a: Box, b: Box) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 0.5 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 0.5;

const storySizes: Size[] = [...LOW_PHONES, ...TOUCH.filter(([w, h]) => h > w || w === 1024), [1366, 768], [1440, 900]];
for (const size of storySizes) {
  test(`story steps ${size.join('x')}`, async ({ browser }, info) => {
    const { page, errors } = await open(browser, '/', size);
    for (const step of [0, 1, 2]) {
      await toStoryStep(page, step);
      await page.screenshot({ path: shot(info.project.name, `story-${size.join('x')}-0${step + 1}`) });
      const own = `.step[data-step="${step}"]`;
      await expect(page.locator(`${own} .cta`), `step ${step + 1} is shown`).toHaveCSS('visibility', 'visible');
      const b = await boxes(page, {
        menu: '.nav-header', bigPhoto: '.shape.big', smallPhoto: '.shape.small',
        heading: `${own} .heading`, button: `${own} .cta`, progress: '.story .progress',
      });
      // (the two photos lie partly over each other by design)
      const names = Object.keys(b);
      const hits = names.flatMap((n, i) => names.slice(i + 1).filter((m) => !(n === 'bigPhoto' && m === 'smallPhoto') && cross(b[n], b[m])).map((m) => `${n} / ${m}`));
      expect.soft(hits, `step ${step + 1}: parts over each other`).toEqual([]);
      for (const n of names) {
        expect.soft(b[n].bottom, `step ${step + 1}: ${n} above the foot of the screen`).toBeLessThanOrEqual(size[1] + 0.5);
      }
      expect.soft(b.bigPhoto.bottom - b.bigPhoto.top, `step ${step + 1}: the photo is still a photo`).toBeGreaterThan(120);
    }
    expect.soft(errors, 'console').toEqual([]);
    await page.context().close();
  });
}

const few: Size[] = [[320, 568], [390, 844], [768, 1024], [1440, 900]];
for (const size of few) {
  test(`menu open ${size.join('x')}`, async ({ browser }, info) => {
    const { page, errors } = await open(browser, '/about/', size);
    const colour = () => page.evaluate((touch) => getComputedStyle(document.querySelector('.nav-glass')!, touch ? '::after' : null).backgroundColor, isTouch(size));
    expect.soft(await colour(), 'closed bar').toBe('rgb(30, 26, 22)');
    const closed = await page.evaluate(() => document.querySelector('.nav-glass')!.getBoundingClientRect().width);
    expect(closed).toBeGreaterThan(200);
    await page.locator('#menu-btn').click();
    await page.waitForTimeout(250);
    await page.screenshot({ path: shot(info.project.name, `menu-${size.join('x')}-opening`) });
    await page.waitForTimeout(1900);
    await page.screenshot({ path: shot(info.project.name, `menu-${size.join('x')}`) });
    expect.soft(await colour(), 'open menu').toBe('rgb(30, 26, 22)');
    await expect(page.locator('.nav-links a').last()).toBeInViewport({ ratio: 1 });
    expect.soft(await overflow(page, size[0])).toBe(0);
    expect.soft(errors, 'console').toEqual([]);
    await page.context().close();
  });

  test(`enquire form ${size.join('x')}`, async ({ browser }, info) => {
    const { page, errors } = await open(browser, '/about/', size);
    await page.locator('.nav-pill [data-contact-trigger]').click();
    await page.waitForTimeout(3200);
    await page.screenshot({ path: shot(info.project.name, `form-${size.join('x')}`) });
    await page.locator('#contact-title').screenshot({ path: shot(info.project.name, `form-title-${size.join('x')}`) });
    // the tails of y and g reach ~0.21em under the line of this font; the window must leave them that room
    const room = await page.evaluate(() => {
      const h = document.querySelector<HTMLElement>('#contact-title')!;
      const words = h.firstElementChild!.getBoundingClientRect();
      return (h.getBoundingClientRect().bottom - words.bottom) / parseFloat(getComputedStyle(h).fontSize);
    });
    expect.soft(room, 'room under the heading, em').toBeGreaterThan(0.2);
    const cutTabs = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>('.tab .word')].filter((w) => w.scrollWidth > w.clientWidth + 1).map((w) => w.textContent));
    expect.soft(cutTabs, 'tabs with a cut word').toEqual([]);
    await expect(page.locator('#cf-name')).toBeVisible();
    expect.soft(await overflow(page, size[0])).toBe(0);
    expect.soft(errors, 'console').toEqual([]);
    await page.context().close();
  });
}

for (const size of [[320, 568], [390, 844], [768, 1024], [1440, 900]] as Size[]) {
  test(`kittens without WebGL2 ${size.join('x')}`, async ({ browser }, info) => {
    const context = { hasTouch: isTouch(size) };
    const off = async (b: typeof browser) => {
      // the page asks a canvas for WebGL2 before anything else can run: refuse it from the start
      const c = b.newContext.bind(b);
      return { newContext: async (o: Parameters<typeof c>[0]) => {
        const ctx = await c(o);
        await ctx.addInitScript(() => {
          const get = HTMLCanvasElement.prototype.getContext as (...a: unknown[]) => unknown;
          HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, ...a: unknown[]) {
            return a[0] === 'webgl2' ? null : get.apply(this, a);
          } as typeof HTMLCanvasElement.prototype.getContext;
        });
        return ctx;
      } } as unknown as typeof browser;
    };
    const { page } = await open(await off(browser), '/available-kittens/', size, context);
    const m = await page.evaluate(() => {
      const r = (s: string) => document.querySelector(s)!.getBoundingClientRect();
      const imgs = [...document.querySelectorAll('.ss-items img')].map((i) => i.getBoundingClientRect());
      const h = r('.head');
      return {
        fallback: document.querySelector('.ss')!.hasAttribute('data-fallback'),
        ratios: imgs.map((i) => i.width / i.height),
        columns: new Set(imgs.map((i) => Math.round(i.left))).size,
        titleOff: (h.left + h.right) / 2 - innerWidth / 2,
        cut: r('.ss-items').bottom - r('.hero').bottom,
      };
    });
    await page.screenshot({ path: shot(info.project.name, `kittens-nogl-${size.join('x')}`) });
    expect(m.fallback).toBe(true);
    for (const ratio of m.ratios) expect.soft(ratio).toBeCloseTo(0.8, 1);
    expect.soft(m.columns).toBeGreaterThanOrEqual(2);
    expect.soft(Math.abs(m.titleOff), 'title off the middle, px').toBeLessThan(1);
    expect.soft(m.cut, 'list cut by the hero, px').toBeLessThanOrEqual(0);
    expect.soft(await overflow(page, size[0])).toBe(0);
    await page.context().close();
  });
}

for (const size of [[390, 844], [1440, 900]] as Size[]) {
  test(`awards come in by themselves ${size.join('x')}`, async ({ browser }, info) => {
    const { page } = await open(browser, '/awards/', size);
    // the opening is calm: the words first, then the photos, about 3.5 s in all; it is looked at once it rests
    await expect(page.locator('.sp-top .sp-lit').last()).toHaveCSS('opacity', '1');
    await expect(page.locator('.sp-canvas')).toHaveCSS('opacity', '1');
    await page.waitForTimeout(1800);
    await page.screenshot({ path: shot(info.project.name, `awards-rest-${size.join('x')}`) });
    const b = await boxes(page, { top: '.sp-top', bottom: '.sp-bottom' });
    for (const w of Object.values(b)) {
      expect.soft(w.left).toBeGreaterThanOrEqual(-1);
      expect.soft(w.right).toBeLessThanOrEqual(size[0] + 1);
    }
    // back on the page in the same session: nothing plays again, all of it stands in the same place as soon as it is built
    await page.goto('/about/');
    await page.goto('/awards/');
    await page.waitForFunction(() => document.querySelector('.sp[data-live] .sp-lit') && !document.documentElement.classList.contains('sp-pending'));
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    expect.soft(await page.locator('.sp-top .sp-lit').last().evaluate((el) => getComputedStyle(el).opacity)).toBe('1');
    const again = await boxes(page, { top: '.sp-top', bottom: '.sp-bottom' });
    expect.soft(Math.abs(again.top.left - b.top.left)).toBeLessThanOrEqual(1);
    expect.soft(Math.abs(again.bottom.left - b.bottom.left)).toBeLessThanOrEqual(1);
    await page.context().close();
  });
}

for (const size of [[320, 568], [1024, 1366], [1440, 900]] as Size[]) {
  for (const path of PAGES) {
    test(`reduced motion ${slug(path)} ${size.join('x')}`, async ({ browser }, info) => {
      const { page, errors } = await open(browser, path, size, { reducedMotion: 'reduce' });
      await page.screenshot({ path: shot(info.project.name, `reduced-${slug(path)}-${size.join('x')}`) });
      const heading = await page.evaluate(() => {
        const h = document.querySelector('h1')!.getBoundingClientRect();
        return { bottom: h.bottom };
      });
      if (path === '/our-cats/') expect.soft(heading.bottom, 'headline on the first screen').toBeLessThanOrEqual(size[1]);
      if (path === '/awards/') expect.soft(await page.evaluate(() => document.querySelector('.sp-top')!.scrollWidth - document.querySelector('.sp-top')!.clientWidth), 'big word cut').toBeLessThanOrEqual(0);
      expect.soft(await overflow(page, size[0])).toBe(0);
      expect.soft(errors, 'console').toEqual([]);
      await page.context().close();
    });
  }
}

// On a touch screen the cats of Our Cats hold the page and take one swipe each, so a jump down the page never gets past them: here they are
// swiped through, down to the foot of the page.
const swipeUp = (page: Page) =>
  page.evaluate(async () => {
    const box = document.querySelector('#scroll-root')!;
    const send = (type: string, y: number) => {
      const e = new Event(type, { bubbles: true, cancelable: true });
      const finger = [{ clientX: 100, clientY: y }];
      const none = type === 'touchend';
      for (const [list, value] of Object.entries({ touches: none ? [] : finger, targetTouches: none ? [] : finger, changedTouches: finger })) {
        Object.defineProperty(e, list, { value });
      }
      box.dispatchEvent(e);
    };
    const from = innerHeight * 0.75;
    send('touchstart', from);
    for (let i = 1; i <= 10; i++) {
      await new Promise((r) => setTimeout(r, 16));
      send('touchmove', from - innerHeight * 0.05 * i);
    }
    send('touchend', from - innerHeight * 0.5);
  });
for (const size of [...LOW_PHONES, ...TOUCH.filter(([, h]) => h > 520)]) {
  test(`our cats, swiped through ${size.join('x')}`, async ({ browser }, info) => {
    const { page, errors } = await open(browser, '/our-cats/', size);
    const wide: Record<string, number> = {};
    const look = async (part: string) => {
      wide[part] = await overflow(page, size[0]);
      await page.screenshot({ path: shot(info.project.name, `cats-${size.join('x')}-${part}`) });
    };
    const jump = async (selector: string, screens = 0) => {
      await page.evaluate(([s, n]) => {
        const box = document.querySelector('#scroll-root')!;
        box.scrollTop += document.querySelector(s as string)!.getBoundingClientRect().top + box.clientHeight * (n as number);
      }, [selector, screens]);
      await page.waitForTimeout(1500);
    };
    await jump('.si-about', 0.25);
    await look('1-tiles');
    const tiles = await page.evaluate(() => [...document.querySelectorAll('.si-col')].map((c) => c.getBoundingClientRect()).map((r) => [r.left, r.right]));
    expect.soft(Math.min(...tiles.map((t) => t[0]))).toBeGreaterThanOrEqual(0);
    expect.soft(Math.max(...tiles.map((t) => t[1]))).toBeLessThanOrEqual(size[0]);
    await jump('[data-cats]', 0.1);
    await page.waitForTimeout(1000);
    await look('2-kita');
    for (const cat of ['3-draco', '4-arya']) {
      await swipeUp(page);
      await page.waitForTimeout(2200);
      await look(cat);
    }
    await swipeUp(page);
    await page.waitForTimeout(600);
    await jump('.wk');
    await look('5-weeks');
    await scrollTo(page, { share: 1 });
    await page.waitForTimeout(1500);
    await look('6-foot');
    await expect(page.locator('footer').last()).toBeInViewport();
    expect.soft(Object.values(wide).every((v) => v === 0), JSON.stringify(wide)).toBe(true);
    expect.soft(errors, 'console').toEqual([]);
    await page.context().close();
  });
}

// The ring of photos on a touch screen: a tap brings a photo to the front, a swipe sideways turns the ring and leaves the page where it is,
// a swipe up scrolls the page.
for (const size of [[390, 844], [768, 1024]] as Size[]) {
  test(`kittens ring by finger ${size.join('x')}`, async ({ browser }, info) => {
    const { page, errors } = await open(browser, '/available-kittens/', size);
    const front = () => page.evaluate(() => [...document.querySelectorAll('.ss-items li')].findIndex((li) => li.hasAttribute('aria-current')));
    const scrolled = () => page.evaluate(() => document.querySelector('#scroll-root')!.scrollTop);
    await expect.poll(front, { timeout: 10_000 }).toBeGreaterThanOrEqual(0); // the opening is over
    const box = (await page.locator('.ss').boundingBox())!;
    const y = box.y + box.height * 0.72;

    await page.touchscreen.tap(box.x + box.width * 0.82, box.y + box.height * 0.66); // the photo to the right of the front one
    await expect(page.locator('.ss-live')).not.toBeEmpty();
    await page.waitForTimeout(1500);
    await page.screenshot({ path: shot(info.project.name, `ring-tap-${size.join('x')}`) });
    expect.soft(await scrolled(), 'a tap leaves the page').toBeLessThan(2);

    if (info.project.name === 'chromium') {
      // real fingers can be sent only through Chrome's own protocol
      const cdp = await page.context().newCDPSession(page);
      const swipe = async (dx: number, dy: number) => {
        const x0 = box.x + box.width / 2 - dx / 2;
        const at = (k: number) => [{ x: x0 + dx * k, y: y + dy * k }];
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: at(0) });
        for (let i = 1; i <= 12; i++) {
          await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: at(i / 12) });
          await page.waitForTimeout(16);
        }
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      };
      const before = await front();
      await swipe(-size[0] * 0.6, 12);
      await page.waitForTimeout(300);
      await page.screenshot({ path: shot(info.project.name, `ring-swipe-${size.join('x')}`) });
      expect.soft(await front(), 'a swipe turns the ring').not.toBe(before);
      await page.waitForTimeout(700);
      expect.soft(await scrolled(), 'a swipe sideways leaves the page').toBeLessThan(2);
      await swipe(10, -250);
      await page.waitForTimeout(700);
      expect.soft(await scrolled(), 'a swipe up scrolls the page').toBeGreaterThan(150);
    }
    expect.soft(errors, 'console').toEqual([]);
    await page.context().close();
  });
}
