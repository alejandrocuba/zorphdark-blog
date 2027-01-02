import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

async function expectNoBlockingAxe(page: import('@playwright/test').Page) {
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa'])
    .analyze();
  const blocking = results.violations.filter((v) => v.impact === 'critical' || v.impact === 'serious');
  expect(blocking).toEqual([]);
}

test.describe('Accessibility & mobile layout guardrails', () => {
  test('homepage has zero serious/critical axe violations and no mobile horizontal overflow', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(overflow).toBe(false);
    await expectNoBlockingAxe(page);
  });

  test('archive page has zero serious/critical axe violations', async ({ page }) => {
    await page.goto('/archivo/');
    await expectNoBlockingAxe(page);
  });

  test('post, tag, and 404 pages have zero serious/critical axe violations', async ({ page }) => {
    await page.goto('/2025/');
    const firstPostHref = await page.locator('article h2 a').first().getAttribute('href');
    expect(firstPostHref).toBeTruthy();

    await page.goto(firstPostHref!);
    await expectNoBlockingAxe(page);

    await page.goto('/etiqueta/ciencia-ficcion/');
    await expectNoBlockingAxe(page);

    await page.goto('/p/me.html');
    await expectNoBlockingAxe(page);

    const notFoundResp = await page.goto('/2099/01/no-existe.html');
    expect(notFoundResp?.status()).toBe(404);
    const footer = page.locator('zd-footer footer');
    await expect(footer).toHaveCSS('opacity', '1');
    await expectNoBlockingAxe(page);
  });
});
