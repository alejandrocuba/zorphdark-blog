import { test, expect } from '@playwright/test';

test.describe('ZorphDark user journeys & technical SEO', () => {
  test('homepage prerenders 12 posts, lang=es, RSS link, canonical, valid JSON-LD, and loads page-2.json', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    const resp = await page.goto('/');
    expect(resp?.status()).toBe(200);
    expect(await page.locator('html').getAttribute('lang')).toBe('es');
    expect(await page.locator('h1').count()).toBe(1);
    expect(await page.locator('article').count()).toBe(12);

    const canonical = await page.locator('link[rel="canonical"]').getAttribute('href');
    expect(canonical).toBe('https://www.zorphdark.com/');
    const rss = await page.locator('link[rel="alternate"][type="application/rss+xml"]').getAttribute('href');
    expect(rss).toBe('https://www.zorphdark.com/rss.xml');

    const jsonLd = await page.locator('script#zorphdark-jsonld').textContent();
    expect(jsonLd).toBeTruthy();
    expect(() => JSON.parse(jsonLd!)).not.toThrow();

    // Load page-2.json via infinite scroll IntersectionObserver
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await expect.poll(async () => page.locator('article').count(), { timeout: 10000 }).toBeGreaterThanOrEqual(24);
    expect(errors).toEqual([]);
  });

  test('legacy .html post route returns HTTP 200 on hard reload with zero trailing-slash redirect', async ({ page }) => {
    await page.goto('/archivo/');
    await expect(page.locator('h1')).toHaveText(/Archivo/i);
    await page.goto('/2025/');
    const firstPostHref = await page.locator('article h2 a').first().getAttribute('href');
    expect(firstPostHref).toMatch(/^\/\d{4}\/\d{2}\/.+\.html$/);

    const resp = await page.goto(firstPostHref!);
    expect(resp?.status()).toBe(200);
    expect(new URL(page.url()).pathname).toBe(firstPostHref);
    expect(await page.locator('h1').count()).toBe(1);
    const jsonLd = await page.locator('script#zorphdark-jsonld').textContent();
    expect(jsonLd).toContain('BlogPosting');
  });

  test('static pages and tag archive resolve cleanly', async ({ page }) => {
    const pubResp = await page.goto('/p/publicaciones.html');
    expect(pubResp?.status()).toBe(200);
    await expect(page.locator('h1')).toBeVisible();

    const tagResp = await page.goto('/etiqueta/ciencia-ficcion/');
    expect(tagResp?.status()).toBe(200);
    await expect(page.locator('h1')).toContainText('#');

    const contactResp = await page.goto('/p/me.html');
    expect(contactResp?.status()).toBe(200);
    const contactForm = page.locator('form[toolname="send_contact_message"]');
    await expect(contactForm).toBeVisible();
    await expect(contactForm).not.toHaveAttribute('toolautosubmit', '');
  });

  test('missing route returns real HTTP 404 and SPA navigation clears noindex meta', async ({ page }) => {
    const notFoundResp = await page.goto('/2099/01/no-existe.html');
    expect(notFoundResp?.status()).toBe(404);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);

    await page.getByRole('link', { name: 'Volver al inicio' }).click();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.locator('meta[name="robots"]')).toHaveCount(0);
  });

  test('static SEO/edge artifacts respond with valid content', async ({ request }) => {
    const robots = await request.get('/robots.txt');
    expect(robots.status()).toBe(200);
    expect(await robots.text()).toContain('Sitemap: https://www.zorphdark.com/sitemap.xml');

    const sitemap = await request.get('/sitemap.xml');
    expect(sitemap.status()).toBe(200);
    const sitemapText = await sitemap.text();
    expect(sitemapText).toContain('https://www.zorphdark.com/');
    expect(sitemapText).not.toContain('zorphdark.blogspot.com');

    const rss = await request.get('/rss.xml');
    expect(rss.status()).toBe(200);
    expect(await rss.text()).toContain('<rss version="2.0"');

    const llms = await request.get('/llms.txt');
    expect(llms.status()).toBe(200);
    expect(await llms.text()).toContain('# ZorphDark');

    const ard = await request.get('/.well-known/ard.json');
    expect(ard.status()).toBe(200);
    const ardJson = await ard.json() as { entries?: unknown[] };
    expect(Array.isArray(ardJson.entries) && ardJson.entries.length > 0).toBe(true);
  });

  test('Pagefind inline archive search loads and returns results under production CSP', async ({ page }) => {
    const cspErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error' && /content security policy|wasm/i.test(msg.text())) {
        cspErrors.push(msg.text());
      }
    });

    const resp = await page.goto('/archivo/');
    expect(resp?.headers()['content-security-policy']).toContain("'wasm-unsafe-eval'");

    const input = page.locator('#zd-archive-search');
    await expect(input).toBeVisible();
    await input.fill('ciencia');
    await expect(page.locator('ul li a[href*="ciencia"], ul li a[href^="/20"]').first()).toBeVisible({ timeout: 10000 });
    expect(cspErrors).toEqual([]);
  });

  test('hero chevron scrolls to recent posts and reveals the single-line CC footer', async ({ page }) => {
    await page.goto('/');
    const footer = page.locator('zd-footer footer');
    await expect(footer).toHaveAttribute('inert', '');

    await page.getByRole('link', { name: 'Desplazarse a más posts' }).click();
    await expect.poll(async () => page.evaluate(() => window.scrollY)).toBeGreaterThan(100);
    await expect(footer).not.toHaveAttribute('inert', '');
    await expect(footer.getByRole('link', { name: /Creative Commons/i }).first()).toHaveAttribute(
      'href',
      '/2008/12/aqu-usted-es-libre-de.html',
    );
    await expect(footer.getByRole('link', { name: 'Código fuente' })).toBeVisible();
    await expect(footer.getByRole('link', { name: 'RSS' })).toBeVisible();
  });
});
