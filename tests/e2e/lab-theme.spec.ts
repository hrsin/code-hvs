/**
 * The default view on /lab/ui (ADR-096). The build under test has no database, so the control says
 * so; saving itself is covered by the unit tests.
 */
import { test, expect } from './fixtures';
import { dropsSecureCookies, NO_SECURE_COOKIES_ON_HTTP, sessionToken } from './lab';

// The lab session cookie is Secure; see tests/e2e/lab.ts.
test.skip(dropsSecureCookies, NO_SECURE_COOKIES_ON_HTTP);

test.describe('as the owner', () => {
  test.use({ labSession: true });

  test('shows the current value and says there is no database', async ({ page }) => {
    await page.goto('/lab/ui');
    const card = page.locator('#site-theme');
    await expect(card).toContainText('Now: Night');
    await expect(card).toContainText('There is no database');
    await expect(card.getByLabel('Default view')).toBeDisabled();
    await expect(card.getByRole('button', { name: 'Save default' })).toBeDisabled();
  });
});

test('only an owner session can post the default', async ({ request, baseURL }) => {
  const post = (session: string | undefined, theme: string) =>
    request.post('/lab/theme', {
      form: { theme },
      maxRedirects: 0,
      headers: {
        origin: baseURL!,
        ...(session ? { cookie: `lab_session=${session}` } : {}),
      },
    });
  expect((await post(undefined, 'night')).status()).toBe(302);
  expect((await post(await sessionToken(['/lab/ui']), 'night')).status()).toBe(302);
  expect((await post(await sessionToken(['/lab/theme']), 'night')).status()).toBe(403);
  const owner = await sessionToken();
  expect((await post(owner, 'dusk')).status()).toBe(400);
  const ok = await post(owner, 'night');
  expect(ok.status()).toBe(303);
  expect(ok.headers()['location']).toBe('/lab/ui?theme=nodb#site-theme');
});

test('a guest of the UI lab sees the value but no control', async ({ request }) => {
  const res = await request.get('/lab/ui', {
    headers: { cookie: `lab_session=${await sessionToken(['/lab/ui'])}` },
  });
  const body = await res.text();
  expect(body).toContain('Default view for the whole site');
  expect(body).not.toContain('action="/lab/theme"');
});
