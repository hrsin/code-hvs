/**
 * The lab's hours page (ADR-077) against the production build, which runs without DATABASE_URL:
 * the page says so, its forms answer 503, and /api/activity has no hours.
 */
import { expect, test } from './fixtures';
import { dropsSecureCookies, NO_SECURE_COOKIES_ON_HTTP } from './lab';

test('the public activity address answers with no hours', async ({ request }) => {
  const res = await request.get('/api/activity');
  expect(res.status()).toBe(200);
  expect(await res.json()).toEqual({ kinds: [], days: [] });
});

test.describe('lab', () => {
  // The lab session cookie is Secure; see tests/e2e/lab.ts.
  test.skip(dropsSecureCookies, NO_SECURE_COOKIES_ON_HTTP);

  test('signed out: the page redirects to the login', async ({ request }) => {
    const res = await request.get('/lab/hours', { maxRedirects: 0 });
    expect(res.status()).toBe(302);
    expect(res.headers()['location']).toMatch(/^\/lab\/login/);
  });

  test.describe('signed in', () => {
    test.use({ labSession: true });

    test('without a database the page says hours are not set up', async ({ page }) => {
      const res = await page.goto('/lab/hours');
      expect(res?.status()).toBe(200);
      await expect(page.getByText("Hours aren't set up yet.")).toBeVisible();
      await expect(page.getByRole('heading', { name: 'Hours', level: 1 })).toBeVisible();
    });

    test('the lab home links to it', async ({ page }) => {
      await page.goto('/lab');
      await expect(page.locator('a[href="/lab/hours"]')).toHaveCount(1);
    });

    test('a form post without a database answers 503', async ({ page, baseURL }) => {
      await page.goto('/lab/hours');
      const status = await page.evaluate(async (origin) => {
        const body = new URLSearchParams({ op: 'removeKind', id: 'coding' });
        const res = await fetch(`${origin}/lab/hours/action`, { method: 'POST', body });
        return res.status;
      }, baseURL);
      expect(status).toBe(503);
    });
  });
});
