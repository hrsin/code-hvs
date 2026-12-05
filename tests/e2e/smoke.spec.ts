import { expect, test } from './fixtures';
import { ROUTES } from './routes';

test.use({ labSession: true }); // ROUTES includes /lab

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
