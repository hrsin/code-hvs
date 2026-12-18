/**
 * Lab login, invites and logout (phase 09 T3) against the production build. Each test claims
 * its own client address (`x-forwarded-for`, passed through by serve-build) so the login rate
 * limiter never couples tests.
 */
import { randomUUID } from 'node:crypto';
import { test, expect, type APIRequestContext } from '@playwright/test';
import { signInvite } from '../../src/core/lab/auth';
import {
  addLabSession,
  inviteToken,
  TEST_LAB_ENV,
  dropsSecureCookies,
  NO_SECURE_COOKIES_ON_HTTP,
} from './lab';

// The lab session cookie is Secure; see tests/e2e/lab.ts.
test.skip(dropsSecureCookies, NO_SECURE_COOKIES_ON_HTTP);

const ip = () =>
  `10.${randomUUID()
    .split('-')
    .slice(0, 3)
    .map((h) => parseInt(h.slice(0, 2), 16))
    .join('.')}`;

/** The owner's user ID and password, as the login form sends them. */
const OWNER = { user: TEST_LAB_ENV.LAB_USER, password: TEST_LAB_ENV.LAB_PASSWORD };

const postLogin = (request: APIRequestContext, form: Record<string, string>, client: string) =>
  request.post('/lab/login', {
    form,
    headers: { 'x-forwarded-for': client },
    maxRedirects: 0,
  });

test.describe('login', () => {
  test('wrong password or user: generic error; both right: lands on next', async ({ page }) => {
    await page.setExtraHTTPHeaders({ 'x-forwarded-for': ip() });
    await page.goto('/lab/ui');
    await expect(page.getByRole('heading', { level: 1, name: 'Lab access' })).toBeVisible();
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);

    for (const [user, password] of [
      [TEST_LAB_ENV.LAB_USER, 'not-the-password'],
      ['someone-else', TEST_LAB_ENV.LAB_PASSWORD],
    ]) {
      await page.getByLabel('User ID').fill(user);
      await page.getByLabel('Password').fill(password);
      const [wrong] = await Promise.all([
        page.waitForResponse((r) => r.request().method() === 'POST'),
        page.getByRole('button', { name: 'Enter' }).click(),
      ]);
      expect(wrong.status()).toBe(401);
      // The answer is a new page: wait for it, or the next fill lands in the old one.
      await page.waitForLoadState('load');
      await expect(page.getByLabel('Password')).toHaveValue('');
      await expect(page.getByRole('alert')).toHaveText('Access denied.');
    }

    await page.getByLabel('User ID').fill(` ${TEST_LAB_ENV.LAB_USER.toUpperCase()} `);
    await page.getByLabel('Password').fill(TEST_LAB_ENV.LAB_PASSWORD);
    await page.getByRole('button', { name: 'Enter' }).click();
    await page.waitForURL('**/lab/ui');
    await expect(page.locator('h1')).toHaveText('UI lab');
    const cookie = (await page.context().cookies()).find((c) => c.name === 'lab_session');
    expect(cookie).toMatchObject({ path: '/lab', httpOnly: true, secure: true, sameSite: 'Lax' });
  });

  test('the session cookie and redirect come with the POST', async ({ request }) => {
    const res = await postLogin(request, { ...OWNER, next: 'https://evil.example/lab' }, ip());
    expect(res.status()).toBe(303);
    expect(res.headers()['location']).toBe('/lab');
    const setCookie = res.headers()['set-cookie'] ?? '';
    expect(setCookie).toMatch(/^lab_session=[\w-]+\.[\w-]+;/);
    expect(setCookie).toMatch(/HttpOnly/i);
    expect(setCookie).toMatch(/Secure/i);
    expect(setCookie).toMatch(/SameSite=Lax/i);
    expect(setCookie).toMatch(/Path=\/lab/);
    expect(res.headers()['cache-control']).toBe('private, no-store');
  });

  test('5 tries per 15 minutes per client, then 429 even with the password', async ({
    request,
  }) => {
    const client = ip();
    for (let i = 0; i < 5; i++) {
      const res = await postLogin(request, { ...OWNER, password: `wrong-${i}` }, client);
      expect(res.status()).toBe(401);
      expect(await res.text()).toContain('Access denied.');
    }
    const blocked = await postLogin(request, OWNER, client);
    expect(blocked.status()).toBe(429);
    expect(Number(blocked.headers()['retry-after'])).toBeGreaterThan(0);
    expect(blocked.headers()['set-cookie']).toBeUndefined();
    // A different client still gets in.
    expect((await postLogin(request, OWNER, ip())).status()).toBe(303);
  });

  test('once a user ID is set, the password alone is refused', async ({ request }) => {
    const res = await postLogin(request, { password: TEST_LAB_ENV.LAB_PASSWORD }, ip());
    expect(res.status()).toBe(401);
    expect(res.headers()['set-cookie']).toBeUndefined();
  });

  test('a cross-site form post is refused', async ({ request }) => {
    const res = await request.post('/lab/login', {
      form: OWNER,
      headers: { origin: 'https://evil.example', 'x-forwarded-for': ip() },
      maxRedirects: 0,
    });
    expect(res.status()).toBe(403);
    expect(res.headers()['set-cookie']).toBeUndefined();
  });

  test('already signed in: the login page goes straight to next', async ({ page, baseURL }) => {
    await addLabSession(page.context(), baseURL!);
    await page.goto('/lab/login?next=%2Flab%2Fui');
    await page.waitForURL('**/lab/ui');
  });
});

test.describe('invites', () => {
  test('a scoped invite opens its route only, and the token leaves the URL', async ({ page }) => {
    const token = await inviteToken(['/lab/ui']);
    await page.goto(`/lab/invite?token=${token}`);
    await page.waitForURL('**/lab/ui');
    expect(page.url()).not.toContain('token');
    await expect(page.locator('h1')).toHaveText('UI lab');

    for (const other of ['/lab', '/lab/embed']) {
      await page.goto(other);
      expect(new URL(page.url()).pathname, other).toBe('/lab/login');
    }
  });

  test('the invite response is a 303 with a scoped cookie and no token anywhere', async ({
    request,
  }) => {
    const token = await inviteToken(['/lab/embed']);
    const res = await request.get(`/lab/invite?token=${token}`, { maxRedirects: 0 });
    expect(res.status()).toBe(303);
    expect(res.headers()['location']).toBe('/lab/embed');
    expect(res.headers()['referrer-policy']).toBe('no-referrer');
    expect(res.headers()['set-cookie']).toMatch(/^lab_session=/);
  });

  test('a bad or expired invite lands on the login page with a generic note', async ({ page }) => {
    const now = Date.now();
    const expired = await signInvite(
      { iat: now - 7200_000, exp: now - 3600_000, scope: ['/lab/ui'] },
      TEST_LAB_ENV.LAB_SECRET,
      now,
    );
    for (const token of [expired, 'junk.token', '']) {
      await page.goto(`/lab/invite?token=${token}`);
      expect(new URL(page.url()).pathname).toBe('/lab/login');
      await expect(page.getByRole('alert')).toHaveText(
        'That invite link is invalid or has expired.',
      );
    }
    expect((await page.context().cookies()).some((c) => c.name === 'lab_session')).toBe(false);
  });

  test('invites are not minted over HTTP', async ({ request }) => {
    for (const path of ['/lab/make-invite', '/api/invite', '/lab/invite/new']) {
      const res = await request.post(path, { maxRedirects: 0, data: {} });
      expect([302, 403, 404, 405], path).toContain(res.status());
      expect(await res.text(), path).not.toContain('/lab/invite?token=');
    }
  });
});

test.describe('Google sign-in', () => {
  test('the button starts a sign-in at Google for this client', async ({ page, request }) => {
    await page.goto('/lab/login?next=%2Flab%2Fui');
    const button = page.getByRole('link', { name: 'Sign in with Google' });
    await expect(button).toHaveAttribute('href', '/lab/google?next=%2Flab%2Fui');
    const res = await request.get('/lab/google?next=/lab/ui', { maxRedirects: 0 });
    expect(res.status()).toBe(303);
    const to = new URL(res.headers()['location']!);
    expect(to.origin + to.pathname).toBe('https://accounts.google.com/o/oauth2/v2/auth');
    expect(to.searchParams.get('client_id')).toBe(TEST_LAB_ENV.GOOGLE_CLIENT_ID);
    expect(to.searchParams.get('redirect_uri')).toMatch(/\/lab\/google\/callback$/);
    const cookie = res.headers()['set-cookie'] ?? '';
    for (const part of [
      /^lab_google=[\w-]+\.[\w-]+;/,
      /HttpOnly/i,
      /Secure/i,
      /SameSite=Lax/i,
      /Path=\/lab/,
      /Max-Age=600/,
    ]) {
      expect(cookie).toMatch(part);
    }
  });

  test('a cancel or a stray callback ends on the login page with one message', async ({ page }) => {
    for (const query of ['error=access_denied', 'code=x&state=y']) {
      await page.setExtraHTTPHeaders({ 'x-forwarded-for': ip() });
      await page.goto(`/lab/google/callback?${query}`);
      await expect(page).toHaveURL(/\/lab\/login\?google=failed$/);
      await expect(page.getByRole('alert')).toHaveText('Access denied.');
    }
  });
});

test('logout clears the session', async ({ page, baseURL }) => {
  await addLabSession(page.context(), baseURL!);
  await page.goto('/lab/ui');
  await expect(page.locator('h1')).toHaveText('UI lab');
  await page.goto('/lab/logout');
  expect(new URL(page.url()).pathname).toBe('/lab/login');
  expect((await page.context().cookies()).some((c) => c.name === 'lab_session')).toBe(false);
  await page.goto('/lab/ui');
  expect(new URL(page.url()).pathname).toBe('/lab/login');
});
