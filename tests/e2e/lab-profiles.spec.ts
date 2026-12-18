/**
 * The lab's profiles page (ADR-076) against the production build, which runs without
 * DATABASE_URL: the page says so, and its forms answer 503.
 */
import { expect, test } from './fixtures';
import { dropsSecureCookies, NO_SECURE_COOKIES_ON_HTTP } from './lab';

// The lab session cookie is Secure; see tests/e2e/lab.ts.
test.skip(dropsSecureCookies, NO_SECURE_COOKIES_ON_HTTP);

test('signed out: the page redirects to the login', async ({ request }) => {
  const res = await request.get('/lab/profiles', { maxRedirects: 0 });
  expect(res.status()).toBe(302);
  expect(res.headers()['location']).toMatch(/^\/lab\/login/);
});

test.describe('signed in', () => {
  test.use({ labSession: true });

  test('without a database the page says profiles are not set up', async ({ page }) => {
    const res = await page.goto('/lab/profiles');
    expect(res?.status()).toBe(200);
    await expect(page.getByText("Profiles aren't set up yet.")).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Profiles', level: 1 })).toBeVisible();
  });

  test('the lab home links to it', async ({ page }) => {
    await page.goto('/lab');
    await expect(page.locator('a[href="/lab/profiles"]')).toHaveCount(1);
  });

  test('a form post without a database answers 503', async ({ page, baseURL }) => {
    await page.goto('/lab/profiles');
    const status = await page.evaluate(async (origin) => {
      const body = new URLSearchParams({ op: 'remove', id: '1' });
      const res = await fetch(`${origin}/lab/profiles/action`, { method: 'POST', body });
      return res.status;
    }, baseURL);
    expect(status).toBe(503);
  });
});
