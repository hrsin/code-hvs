/**
 * Security headers and CSP (phase 11 T2, ADR-054). The production build carries the vercel.json
 * headers (scripts/security-headers.ts copies them into the Build Output), so the local server
 * enforces the same CSP as Vercel: a page that breaks under it fails here first.
 */
import type { Page } from '@playwright/test';
import { dropsSecureCookies } from './lab';
import { CITY_TEST, expect, test } from './fixtures';

/** Collect CSP violations from the first script on every document, iframes included. */
async function watchViolations(page: Page): Promise<() => Promise<string[]>> {
  await page.addInitScript(() => {
    const w = window as unknown as { __csp: string[] };
    w.__csp = [];
    document.addEventListener('securitypolicyviolation', (e) =>
      w.__csp.push(
        `${e.violatedDirective} ${e.blockedURI} at ${e.sourceFile}:${e.lineNumber}:${e.columnNumber}`,
      ),
    );
  });
  return async () => {
    const all: string[] = [];
    for (const frame of page.frames()) {
      all.push(
        ...(await frame.evaluate(() => (window as unknown as { __csp?: string[] }).__csp ?? [])),
      );
    }
    return all;
  };
}

test('every response carries the security headers', async ({ request }) => {
  for (const path of ['/', '/projects/six-layer-ecu', '/no-such-page', '/api/contact']) {
    const res = await request.get(path, { maxRedirects: 0 });
    const h = res.headers();
    expect(h['content-security-policy'], path).toMatch(/default-src 'self'/);
    expect(h['strict-transport-security'], path).toMatch(/max-age=63072000/);
    expect(h['x-content-type-options'], path).toBe('nosniff');
    expect(h['permissions-policy'], path).toMatch(/gyroscope=\(self\)/);
    expect(h['referrer-policy'], path).toBe('strict-origin-when-cross-origin');
  }
  // The lab keeps its own stricter referrer policy (middleware).
  const lab = await request.get('/lab/login');
  expect(lab.headers()['referrer-policy']).toBe('no-referrer');
});

test.describe('with the city running', () => {
  test.use({ sceneQuality: 'auto' });

  test('public pages and client navigation run with no CSP violation', async ({
    page,
    browserName,
  }) => {
    const violations = await watchViolations(page);
    test.setTimeout(CITY_TEST);
    // Textures, shaders, fonts: whatever the city loads. One software renderer is enough (city-scene.spec.ts).
    await page.goto(browserName === 'chromium' ? '/?quality=low' : '/?quality=off');
    expect(await violations()).toEqual([]);
    await page.goto('/projects?quality=off');
    await page.locator('.about a[href="/projects/six-layer-ecu"]').first().click();
    await expect(page).toHaveURL(/six-layer-ecu/);
    expect(await violations()).toEqual([]);
    // The contact form's validation (zod) runs on input: no JIT probe under the CSP.
    await page.goto('/contact?quality=off');
    await page.locator('.about').getByLabel('Email').fill('not-an-email');
    await page.locator('.about').getByLabel('Email').blur();
    expect(await violations()).toEqual([]);
  });
});

test.describe('lab', () => {
  test.skip(dropsSecureCookies, 'WebKit ignores Secure cookies on http://localhost');
  test.use({ labSession: true });

  test('the framed static build runs with no CSP violation', async ({ page }) => {
    const violations = await watchViolations(page);
    await page.goto('/lab/embed');
    const frame = page.locator('iframe').first().contentFrame();
    await expect(frame.locator('#status')).not.toHaveText(/Waiting/);
    expect(await violations()).toEqual([]);
  });
});
