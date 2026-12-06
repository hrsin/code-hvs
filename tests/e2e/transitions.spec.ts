import { expect, test, type Page } from './fixtures';

function trackErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(e.message));
  return errors;
}

/** Overlay hidden, main fully visible with no leftover inline motion styles. */
async function expectSettled(page: Page) {
  const overlay = page.locator('[data-transition-overlay]');
  await expect(overlay).toBeHidden();
  await expect(overlay).toHaveCSS('visibility', 'hidden');
  const main = page.locator('main#main');
  await expect(main).toBeVisible();
  await expect(main).toHaveCSS('opacity', '1');
  await expect
    .poll(() =>
      page.evaluate(() =>
        [...document.querySelectorAll<HTMLElement>('main, main *')].some(
          (n) => n.style.opacity !== '' || n.style.transform !== '',
        ),
      ),
    )
    .toBe(false);
}

const nav = (page: Page, label: string) => page.locator('.nav__list a', { hasText: label });

test.use({ viewport: { width: 1280, height: 800 } });

test('rapid navigation through 5 routes never leaves the overlay stuck', async ({ page }) => {
  const errors = trackErrors(page);
  await page.goto('/');
  // Fire clicks without waiting for each navigation to finish.
  await nav(page, 'Projects').click({ noWaitAfter: true });
  await nav(page, 'Experience').click({ noWaitAfter: true });
  await nav(page, 'Skills').click({ noWaitAfter: true });
  await page.locator('#site-header a.btn[href="/contact"]').click({ noWaitAfter: true });
  await nav(page, 'Projects').click({ noWaitAfter: true });
  await page.waitForURL('**/projects');
  await expect(page.locator('h1')).toHaveText('Projects');
  await expectSettled(page);
  expect(errors).toEqual([]);
});

test('after a navigation: focus on the new h1 and the route is announced', async ({ page }) => {
  await page.goto('/');
  await nav(page, 'Experience').click();
  await page.waitForURL('**/experience');
  await expect(page.locator('h1')).toBeFocused();
  await expect(page.locator('.astro-route-announcer')).toHaveText(/Experience/);
  await expect(page.locator('.astro-route-announcer')).toHaveAttribute(
    'aria-live',
    /polite|assertive/,
  );
  await expectSettled(page);
});

test('back/forward plays the wipe in reverse and restores scroll', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 400 });
  await page.goto('/skills');
  await page.evaluate(() => window.scrollTo(0, 150));
  await expect.poll(() => page.evaluate(() => Math.round(window.scrollY))).toBe(150);
  // The nav is hidden after scrolling down; keyboard focus brings it back.
  await nav(page, 'Projects').focus();
  await page.keyboard.press('Enter');
  await page.waitForURL('**/projects');
  await expect(page.locator('[data-transition-overlay]')).toHaveAttribute('data-reverse', 'false');
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
  await page.goBack();
  await page.waitForURL('**/skills');
  await expect(page.locator('[data-transition-overlay]')).toHaveAttribute('data-reverse', 'true');
  await expect.poll(() => page.evaluate(() => Math.round(window.scrollY))).toBe(150);
  await expectSettled(page);
});

test.describe('reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });
  test('transitions still complete and settle (opacity only)', async ({ page }) => {
    const errors = trackErrors(page);
    await page.goto('/');
    await nav(page, 'Skills').click();
    await page.waitForURL('**/skills');
    await expect(page.locator('h1')).toBeFocused();
    await expectSettled(page);
    expect(errors).toEqual([]);
  });
});

// Brief §8.2.6: browsers without the View Transition API (older Safari/Firefox) take the router's
// fallback swap; the GSAP enter/leave and the persisted shell must not depend on the API.
test('without the View Transition API: navigation swaps, settles and keeps the shell', async ({
  page,
}) => {
  const errors = trackErrors(page);
  await page.addInitScript(() => {
    delete (Document.prototype as Partial<Document>).startViewTransition;
  });
  await page.goto('/');
  expect(await page.evaluate(() => 'startViewTransition' in document)).toBe(false);
  const header = await page.locator('#site-header').elementHandle();
  await nav(page, 'Projects').click();
  await page.waitForURL('**/projects');
  await expect(page.locator('h1')).toHaveText('Projects');
  await expectSettled(page);
  await nav(page, 'Skills').click();
  await page.waitForURL('**/skills');
  await expect(page.locator('h1')).toHaveText('Skills');
  await expectSettled(page);
  expect(await header!.evaluate((h) => h.isConnected)).toBe(true); // the same, persisted node
  await page.goBack();
  await page.waitForURL('**/projects');
  await expectSettled(page);
  expect(errors).toEqual([]);
});
