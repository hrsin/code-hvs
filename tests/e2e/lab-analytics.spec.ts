/**
 * The lab's analytics page (ADR-075) against the production build, which runs without
 * DATABASE_URL: the page says so (on the lab shell, with no figures), and lab visits mark the
 * browser as the owner's.
 */
import { expect, test } from './fixtures';
import { dropsSecureCookies, NO_SECURE_COOKIES_ON_HTTP } from './lab';

// The lab session cookie is Secure; see tests/e2e/lab.ts.
test.skip(dropsSecureCookies, NO_SECURE_COOKIES_ON_HTTP);

test('signed out: the page redirects to the login', async ({ request }) => {
  const res = await request.get('/lab/analytics', { maxRedirects: 0 });
  expect(res.status()).toBe(302);
  expect(res.headers()['location']).toMatch(/^\/lab\/login/);
});

test.describe('signed in', () => {
  test.use({ labSession: true });

  test('without a database the page says analytics is not set up', async ({ page }) => {
    const res = await page.goto('/lab/analytics');
    expect(res?.status()).toBe(200);
    await expect(page.getByText("Analytics isn't set up yet.")).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Analytics', level: 1 })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Your own visits', level: 2 })).toBeVisible();
    // No data, no figures: no range pills and no cards that would show zeros as facts.
    await expect(page.getByRole('group', { name: 'Time range' })).toHaveCount(0);
    await expect(page.getByRole('heading', { name: 'Visits', exact: true })).toHaveCount(0);
  });

  test('the page is on the lab shell, with Analytics current in the menu', async ({ page }) => {
    await page.goto('/lab/analytics?range=7d&pages=least');
    // By selector, not role: on a phone the menu is folded away, so it has no accessible role.
    const current = page.locator('nav[aria-label="Lab"] a[aria-current="page"]');
    await expect(current).toHaveAttribute('href', '/lab/analytics');
  });

  test('the lab home links to it', async ({ page }) => {
    await page.goto('/lab');
    await expect(page.locator('a[href="/lab/analytics"]')).toHaveCount(1);
  });

  test('a lab visit leaves this browser out of the counts, and the switch undoes it', async ({
    page,
  }) => {
    const posts: string[] = [];
    await page.route('**/api/collect', async (route) => {
      posts.push(route.request().postData() ?? '');
      await route.fulfill({ status: 204 });
    });
    await page.goto('/lab');
    expect(await page.evaluate(() => localStorage.getItem('hvs-owner'))).toBe('1');
    await page.goto('/');
    await page.waitForTimeout(400);
    expect(posts).toEqual([]);

    await page.goto('/lab/analytics');
    const box = page.getByRole('checkbox', { name: 'Count my visits from this browser' });
    await expect(box).not.toBeChecked();
    await box.check();
    expect(await page.evaluate(() => localStorage.getItem('hvs-owner'))).toBe('off');
    await page.goto('/lab');
    expect(await page.evaluate(() => localStorage.getItem('hvs-owner'))).toBe('off');
    await page.goto('/');
    await expect.poll(() => posts.length).toBeGreaterThan(0);
  });
});
