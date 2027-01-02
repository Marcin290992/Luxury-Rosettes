import { expect, test } from '@playwright/test';

// The post is answered here: nothing is sent to Netlify.
for (const [name, status, stays] of [['the thank-you line goes away by itself', 200, false], ['an error stays', 500, true]] as const) {
  test(`contact form: ${name}`, async ({ page }) => {
    await page.route('**/*', (route) => (route.request().method() === 'POST' ? route.fulfill({ status, body: '' }) : route.fallback()));
    await page.goto('/privacy/');
    await page.evaluate(() => document.dispatchEvent(new CustomEvent('open-contact-modal')));
    await page.locator('#cf-name').fill('Ann');
    await page.locator('#cf-email').fill('ann@example.com');
    await page.locator('#cf-message').fill('Hello');
    await page.locator('.contact-form .send').click();
    const line = page.locator('.contact-status');
    await expect(line).toHaveText(stays ? /did not go through/ : /Thank you/);
    await page.waitForTimeout(3000);
    await expect(line).not.toBeEmpty();
    await page.waitForTimeout(5000);
    if (stays) await expect(line).not.toBeEmpty();
    else await expect(line).toBeEmpty();
  });
}
