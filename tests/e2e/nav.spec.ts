import { expect, test, tabSkipsLinks, TAB_SKIPS_LINKS, type Page } from './fixtures';
import { scrollAsUser } from './helpers/input';

/** Start collecting layout-shift entries (including ones flagged as input-driven). */
async function watchShifts(page: Page) {
  await page.evaluate(() => {
    const w = window as unknown as { __shifts: number[] };
    w.__shifts = [];
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) w.__shifts.push((e as unknown as { value: number }).value);
    }).observe({ type: 'layout-shift', buffered: false });
  });
}
const shiftTotal = (page: Page) =>
  page.evaluate(() =>
    (window as unknown as { __shifts: number[] }).__shifts.reduce((a, b) => a + b, 0),
  );

test.describe('desktop nav', () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test('keyboard-only: tab to a link, Enter navigates, active state follows', async ({
    page,
    browserName,
  }) => {
    test.skip(tabSkipsLinks(browserName), TAB_SKIPS_LINKS);
    await page.goto('/');
    await page.keyboard.press('Tab'); // skip link
    await page.keyboard.press('Tab'); // logo
    await expect(page.getByRole('link', { name: 'HVS — home' })).toBeFocused();
    await page.keyboard.press('Tab');
    const projects = page.locator('.nav__list a', { hasText: 'Projects' });
    await expect(projects).toBeFocused();
    await page.keyboard.press('Enter');
    await page.waitForURL('**/projects');
    await expect(projects).toHaveAttribute('aria-current', 'page');
    await expect(page.locator('[data-nav-indicator]')).toHaveAttribute('data-active', 'true');
    // Section match: a project detail keeps "Projects" current.
    await page.goto('/projects/six-layer-ecu');
    await expect(projects).toHaveAttribute('aria-current', 'page');
  });

  test('hides on scroll down, shows on scroll up, glass after 40px', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 400 });
    await page.goto('/skills');
    const header = page.locator('#site-header');
    await expect(header).toHaveAttribute('data-nav-scrolled', 'false');
    await page.mouse.move(600, 300);
    await scrollAsUser(page, 300);
    await expect(header).toHaveAttribute('data-nav-hidden', 'true');
    await expect(header).toHaveAttribute('data-nav-scrolled', 'true');
    // Smooth scroll eases; wait until it settles before reversing direction.
    await expect.poll(() => page.evaluate(() => Math.round(window.scrollY))).toBeGreaterThan(250);
    await page.waitForTimeout(1200);
    await scrollAsUser(page, -60);
    await expect(header).toHaveAttribute('data-nav-hidden', 'false');
  });
});

test.describe('mobile menu', () => {
  test.use({ viewport: { width: 375, height: 700 } });

  test('opens by keyboard, traps focus, Esc closes and restores focus, no CLS', async ({
    page,
    browserName,
  }) => {
    test.skip(tabSkipsLinks(browserName), TAB_SKIPS_LINKS);
    await page.goto('/experience');
    const toggle = page.locator('[data-nav-toggle]');
    const before = await page.locator('main h1').boundingBox();
    const widthBefore = await page.evaluate(() => document.documentElement.clientWidth);
    await watchShifts(page);

    await toggle.focus();
    await page.keyboard.press('Enter');
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    await expect(toggle).toHaveAttribute('aria-label', 'Close menu');
    await expect(page.locator('.nav__menu-link').first()).toBeFocused();
    await expect(page.locator('html')).toHaveAttribute('data-scroll-lock', '');
    await expect(page.locator('main')).toHaveJSProperty('inert', true);

    // Tab cycles inside toggle + panel only (5 links + toggle).
    for (let i = 0; i < 6; i++) await page.keyboard.press('Tab');
    await expect(page.locator('.nav__menu-link').first()).toBeFocused();
    await page.keyboard.press('Shift+Tab');
    await expect(toggle).toBeFocused();

    const after = await page.locator('main h1').boundingBox();
    expect(after).toEqual(before);
    // scrollbar-gutter: stable keeps the gutter while the lock hides overflow.
    expect(await page.evaluate(() => document.documentElement.clientWidth)).toBe(widthBefore);
    expect(await shiftTotal(page)).toBe(0);

    await page.keyboard.press('Escape');
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await expect(toggle).toBeFocused();
    await expect(page.locator('main')).toHaveJSProperty('inert', false);
    await expect(page.locator('html')).not.toHaveAttribute('data-scroll-lock', '');
  });

  test('a menu link navigates and closes the menu', async ({ page }) => {
    await page.goto('/');
    await page.locator('[data-nav-toggle]').click();
    await page.locator('.nav__menu-link', { hasText: 'Skills' }).click();
    await page.waitForURL('**/skills');
    await expect(page.locator('#site-header')).toHaveAttribute('data-menu-open', 'false');
    await expect(page.locator('main')).toHaveJSProperty('inert', false);
    await expect(page.locator('h1')).toHaveText('Skills');
  });
});
