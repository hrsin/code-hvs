import { expect, test } from './fixtures';
import { clickNav, scrollAsUser } from './helpers/input';

test('footer links are correct; external ones are safe and marked', async ({ page }) => {
  await page.goto('/');
  const footer = page.locator('footer.site-footer');
  await expect(footer.locator('a[href="https://github.com/hrsin"]')).toHaveCount(1);
  await expect(footer.locator('a[href="https://www.linkedin.com/in/harshvsingh2027"]')).toHaveCount(
    1,
  );
  await expect(footer.locator('a[href^="mailto:"]')).toHaveCount(1);
  await expect(footer.locator('a[href="/resume.pdf"][download]')).toHaveCount(1);

  for (const a of await footer.locator('a[href^="http"]').all()) {
    await expect(a).toHaveAttribute('rel', 'noopener noreferrer');
    await expect(a).toHaveAttribute('target', '_blank');
    await expect(a.locator('.link__ext')).toHaveCount(1);
    await expect(a).toContainText('(opens in a new tab)');
  }
  const resume = await page.request.get('/resume.pdf');
  expect(resume.status()).toBe(200);
});

test('sound toggle flips the global mute and persists across navigation', async ({ page }) => {
  await page.goto('/');
  const toggle = page.locator('.footer__sound');
  await expect(toggle).toHaveAttribute('aria-pressed', 'false');
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-pressed', 'true');
  expect(await page.evaluate(() => localStorage.getItem('hvs:sound'))).toBe('on');
  // The landing page is now taller than one screen: reaching the footer hid the nav (scroll down).
  // Scrolling back up brings it back, as it would for a visitor.
  await scrollAsUser(page, -100_000);
  await expect(page.locator('#site-header')).toHaveAttribute('data-nav-hidden', 'false');
  await clickNav(page, 'Skills');
  await page.waitForURL('**/skills');
  await expect(page.locator('.footer__sound')).toHaveAttribute('aria-pressed', 'true');
});

test('back to top returns to the top of the page', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 500 });
  await page.goto('/skills');
  await page.locator('[data-back-to-top]').scrollIntoViewIfNeeded();
  expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(100);
  await page.locator('[data-back-to-top]').click();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
});

test.describe('reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });
  test('footer indicator says reduced', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('.footer__motion-reduced')).toBeVisible();
    await expect(page.locator('.footer__motion-full')).toBeHidden();
  });
});
