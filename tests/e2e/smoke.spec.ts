import { expect, test } from '@playwright/test';

/** Every route in Brief §3 (one project slug stands in for /projects/[slug]). */
export const ROUTES = [
  '/',
  '/projects',
  '/projects/six-layer-ecu',
  '/experience',
  '/skills',
  '/contact',
  '/lab',
] as const;

for (const route of ROUTES) {
  test(`${route} responds 200 and has exactly one h1`, async ({ page }) => {
    const response = await page.goto(route);
    expect(response?.status()).toBe(200);
    await expect(page.locator('h1')).toHaveCount(1);
    await expect(page.locator('h1')).toBeVisible();
  });
}

test('unknown route serves the 404 page', async ({ page }) => {
  const response = await page.goto('/no-such-page');
  expect(response?.status()).toBe(404);
  await expect(page.locator('h1')).toHaveText('Signal lost');
});

test('lab routes are noindex', async ({ page }) => {
  await page.goto('/lab');
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
});
