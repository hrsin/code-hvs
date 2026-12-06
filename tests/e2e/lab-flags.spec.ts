/**
 * Lab flag preview (phase 09 T5): the owner toggles a flag in the lab panel and sees it on lab
 * pages for that session only; the cookie means nothing without a valid session, and public
 * (static) pages keep the build flags.
 */
import { test, expect } from '@playwright/test';
import { addLabSession, sessionToken, dropsSecureCookies, NO_SECURE_COOKIES_ON_HTTP } from './lab';

// The lab session cookie is Secure; see tests/e2e/lab.ts.
test.skip(dropsSecureCookies, NO_SECURE_COOKIES_ON_HTTP);

const flagsOf = async (page: import('@playwright/test').Page) =>
  ((await page.locator('html').getAttribute('data-flags')) ?? '').split(' ').filter(Boolean);

test('toggling aiChat previews it for this session only', async ({ page, browser, baseURL }) => {
  await addLabSession(page.context(), baseURL!);
  await page.goto('/lab');
  const row = page.locator('#lab-flags tr[data-flag="aiChat"]');
  await expect(row.locator('.lab-flags__state')).toHaveText('off');
  expect(await flagsOf(page)).not.toContain('aiChat');

  // The ClientRouter may submit the form with fetch; wait for the new state, not a URL.
  await row.getByRole('button', { name: 'Turn aiChat on for this session' }).click();
  await expect(row.locator('.lab-flags__state')).toHaveText('on');
  await expect(row).toContainText('lab');
  await expect(page.locator('html')).toHaveAttribute('data-flags', /\baiChat\b/);
  await page.goto('/lab/ui');
  expect(await flagsOf(page)).toContain('aiChat');
  const cookie = (await page.context().cookies()).find((c) => c.name === 'lab_flags');
  expect(cookie).toMatchObject({ path: '/lab', httpOnly: true, secure: true, sameSite: 'Lax' });

  // Public pages are static: build flags only.
  await page.goto('/projects');
  expect(await flagsOf(page)).not.toContain('aiChat');

  // Another session (another browser context) is unaffected.
  const other = await browser.newContext();
  await addLabSession(other, baseURL!);
  const otherPage = await other.newPage();
  await otherPage.goto('/lab');
  expect(await flagsOf(otherPage)).not.toContain('aiChat');
  await other.close();

  // Reset returns to the build value.
  await page.goto('/lab');
  await row.getByRole('button', { name: 'Reset aiChat' }).click();
  await expect(row.locator('.lab-flags__state')).toHaveText('off');
  await expect(page.locator('html')).not.toHaveAttribute('data-flags', /\baiChat\b/);
  expect((await page.context().cookies()).some((c) => c.name === 'lab_flags')).toBe(false);
});

test('the lab_flags cookie is ignored without a valid session', async ({ request }) => {
  const cookie = (session?: string) =>
    ['lab_flags=aiChat%3A1', session && `lab_session=${session}`].filter(Boolean).join('; ');
  const withSession = await request.get('/lab/ui', {
    headers: { cookie: cookie(await sessionToken()) },
  });
  expect(await withSession.text()).toMatch(/data-flags="[^"]*aiChat/);

  for (const session of [undefined, 'junk.token']) {
    const res = await request.get('/lab/ui', {
      headers: { cookie: cookie(session) },
      maxRedirects: 0,
    });
    expect(res.status()).toBe(302); // no session: the gate answers, no page and no flags
  }
  const login = await request.get('/lab/login', { headers: { cookie: cookie() } });
  expect(await login.text()).not.toMatch(/data-flags="[^"]*aiChat/);
});

test('flag changes need an owner session and a known flag', async ({ request }) => {
  const post = (session: string | undefined, form: Record<string, string>) =>
    request.post('/lab/flags', {
      form,
      maxRedirects: 0,
      headers: session ? { cookie: `lab_session=${session}` } : {},
    });
  expect((await post(undefined, { name: 'aiChat', action: 'on' })).status()).toBe(302);
  const guest = await sessionToken(['/lab/ui']);
  expect((await post(guest, { name: 'aiChat', action: 'on' })).status()).toBe(302);
  const owner = await sessionToken();
  expect((await post(owner, { name: 'nope', action: 'on' })).status()).toBe(400);
  const ok = await post(owner, { name: 'aiChat', action: 'on' });
  expect(ok.status()).toBe(303);
  expect(ok.headers()['set-cookie']).toMatch(/^lab_flags=aiChat(:|%3A)1;.*Path=\/lab/);
});
