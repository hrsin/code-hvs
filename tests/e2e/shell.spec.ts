/** The classic shell (header, footer, loader, cursor), now only around the lab and the 404 page. */
import { expect, heading, test, tabSkipsLinks, TAB_SKIPS_LINKS } from './fixtures';
import { SHELL_ROUTES } from './routes';

for (const route of SHELL_ROUTES) {
  test(`${route}: landmarks, and no 3D`, async ({ page }) => {
    await page.goto(route);
    await expect(page.locator('body > header#site-header')).toHaveCount(1);
    await expect(page.locator('main#main')).toHaveCount(1);
    await expect(page.locator('body > footer')).toHaveCount(1);
    await expect(page.locator('h1')).toHaveCount(1);
    await expect(page.locator('canvas')).toHaveCount(0);
  });
}

test('the skip link moves focus into main', async ({ page, browserName }) => {
  test.skip(tabSkipsLinks(browserName), TAB_SKIPS_LINKS);
  await page.goto('/no-such-page');
  await page.keyboard.press('Tab');
  await expect(page.locator('.skip-link')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('main#main')).toBeFocused();
});

test('its links lead to the city', async ({ page }) => {
  await page.goto('/no-such-page');
  await page.getByRole('link', { name: 'Return to base' }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.locator('html')).toHaveAttribute('data-city', 'flat');
  await expect(heading(page)).toBeVisible();
});

test('mobile menu: opens, holds focus, Esc closes it', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 700 });
  await page.goto('/no-such-page');
  const toggle = page.locator('[data-nav-toggle]');
  await toggle.focus();
  await page.keyboard.press('Enter');
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await expect(page.locator('.nav__menu-link').first()).toBeFocused();
  await expect(page.locator('main')).toHaveJSProperty('inert', true);
  await page.keyboard.press('Escape');
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await expect(toggle).toBeFocused();
});

test('footer: external links are safe, the resume is there', async ({ page }) => {
  await page.goto('/no-such-page');
  const footer = page.locator('footer.site-footer');
  for (const a of await footer.locator('a[href^="http"]').all()) {
    await expect(a).toHaveAttribute('rel', 'noopener noreferrer');
    await expect(a).toContainText('(opens in a new tab)');
  }
  expect((await page.request.get('/resume.pdf')).status()).toBe(200);
});
