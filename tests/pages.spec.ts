import { expect, test } from '@playwright/test';
import { LOW_PHONES, MOUSE, PAGES, TOUCH, open, overflow, scrollTo, shot, slug } from './helpers';

// Every page at every size: no wider than the screen, nothing wrong in the console, pictures of its top, middle and foot.
for (const size of [...TOUCH, ...LOW_PHONES, ...MOUSE]) {
  for (const path of PAGES) {
    test(`${slug(path)} ${size.join('x')}`, async ({ browser }, info) => {
      const { page, errors } = await open(browser, path, size);
      const name = (part: string) => shot(info.project.name, `${slug(path)}-${size.join('x')}-${part}`);
      const wide: Record<string, number> = {};
      for (const [part, share] of [['1-top', 0], ['2-middle', 0.5], ['3-foot', 1]] as const) {
        if (share) {
          await scrollTo(page, { share });
          await page.waitForTimeout(1800); // the scenes follow the scroll with a little lag
        }
        wide[part] = await overflow(page, size[0]);
        await page.screenshot({ path: name(part) });
      }
      expect.soft(wide, 'px wider than the screen').toEqual({ '1-top': 0, '2-middle': 0, '3-foot': 0 });
      expect.soft(errors, 'console').toEqual([]);
      await page.context().close();
    });
  }
}
