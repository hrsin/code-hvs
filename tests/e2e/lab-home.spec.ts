/**
 * Lab home, lab projects and gated static builds (phase 09 T4) against the production build.
 */
import { test, expect, type APIRequestContext } from '@playwright/test';
import { addLabSession, sessionToken, dropsSecureCookies, NO_SECURE_COOKIES_ON_HTTP } from './lab';

// The lab session cookie is Secure; see tests/e2e/lab.ts.
test.skip(dropsSecureCookies, NO_SECURE_COOKIES_ON_HTTP);

const get = (request: APIRequestContext, path: string, cookie?: string) =>
  request.get(path, {
    maxRedirects: 0,
    headers: cookie ? { cookie: `lab_session=${cookie}` } : {},
  });

test.describe('signed out', () => {
  test('the lab home, lab-sample and builds all redirect to login', async ({ request }) => {
    for (const path of [
      '/lab',
      '/lab/ui',
      '/lab/embed',
      '/lab/projects/lab-sample',
      '/lab/builds/hello/',
      '/lab/builds/hello/app.js',
    ]) {
      const res = await get(request, path);
      expect(res.status(), path).toBe(302);
      expect(res.headers()['location'], path).toMatch(/^\/lab\/login/);
    }
  });

  test('lab-sample is not public anywhere', async ({ request }) => {
    expect((await get(request, '/projects/lab-sample')).status()).toBe(404);
    expect(await (await get(request, '/projects')).text()).not.toContain('lab-sample');
    expect(await (await get(request, '/sitemap-0.xml')).text()).not.toContain('/lab');
  });
});

test.describe('signed in', () => {
  test('home lists lab projects, tools and flags; logout works', async ({ page, baseURL }) => {
    await addLabSession(page.context(), baseURL!);
    await page.goto('/lab');
    await expect(page.locator('h1')).toHaveText('Lab');
    const projects = page.locator('#lab-projects');
    await expect(projects.getByRole('link', { name: 'Lab Sample' })).toHaveAttribute(
      'href',
      '/lab/projects/lab-sample',
    );
    const tools = page.locator('#lab-tools');
    for (const [name, href] of [
      ['UI lab', '/lab/ui'],
      ['Embed template', '/lab/embed'],
    ]) {
      await expect(tools.getByRole('link', { name })).toHaveAttribute('href', href);
    }
    await expect(page.locator('#lab-ai')).toHaveCount(0); // mock AI slots removed (ADR-081)
    await expect(page.locator('#lab-flags tbody tr')).not.toHaveCount(0);
    await expect(page.locator('#lab-flags')).toContainText('aiChat');

    // On a phone the logout sits in the folded menu: open it first.
    const menu = page.getByRole('button', { name: 'Menu' });
    if (await menu.isVisible()) await menu.click();
    await page.getByRole('button', { name: 'Log out' }).click();
    await page.waitForURL('**/lab/login');
    await page.goto('/lab');
    expect(new URL(page.url()).pathname).toBe('/lab/login');
  });

  test('the sidebar hides to the left, stays hidden on reload and comes back', async ({
    page,
    baseURL,
  }) => {
    await addLabSession(page.context(), baseURL!);
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/lab');
    const nav = page.locator('nav[aria-label="Lab"]');
    const show = page.getByRole('button', { name: 'Show sidebar' });
    await expect(show).toBeHidden();
    await page.getByRole('button', { name: 'Hide sidebar' }).click();
    await expect(nav).toBeHidden();
    await expect(show).toBeFocused();
    await page.reload();
    await expect(nav).toBeHidden(); // rendered hidden by the server: no flash
    await page.getByRole('button', { name: 'Show sidebar' }).click();
    await expect(nav).toBeVisible();
    await expect(show).toBeHidden();
  });

  test('the lab menu shows at 1280px and folds behind "Menu" at 360px', async ({
    page,
    baseURL,
  }) => {
    await addLabSession(page.context(), baseURL!);
    const nav = page.locator('nav[aria-label="Lab"]');
    const menu = page.getByRole('button', { name: 'Menu' });

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/lab');
    await expect(nav).toBeVisible();
    await expect(nav.getByRole('link', { name: 'Overview' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    await expect(menu).toBeHidden();

    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto('/lab');
    await expect(nav).toBeHidden();
    await expect(menu).toHaveAttribute('aria-expanded', 'false');
    await menu.click();
    await expect(nav).toBeVisible();
    await expect(menu).toHaveAttribute('aria-expanded', 'true');
    await page.keyboard.press('Escape');
    await expect(nav).toBeHidden();
    await expect(menu).toBeFocused();
  });

  test('an invited guest gets the top bar above the page, with no menu', async ({
    page,
    baseURL,
  }) => {
    await addLabSession(page.context(), baseURL!, await sessionToken(['/lab/projects/lab-sample']));
    for (const width of [360, 1280]) {
      await page.setViewportSize({ width, height: 800 });
      await page.goto('/lab/projects/lab-sample');
      await expect(page.locator('h1')).toHaveText('Lab Sample');
      await expect(page.locator('nav[aria-label="Lab"]')).toHaveCount(0);
      const bar = await page.locator('.lab-topbar').boundingBox();
      const main = await page.locator('main#main').boundingBox();
      expect(bar && main, `${width}px`).toBeTruthy();
      // Stacked, not side by side: the bar ends where <main> starts, and both span the width.
      expect(main!.y, `${width}px`).toBeGreaterThanOrEqual(bar!.y + bar!.height - 1);
      expect(main!.width, `${width}px`).toBeGreaterThanOrEqual(bar!.width - 1);
    }
  });

  test('lab-sample renders under /lab/projects; other slugs are a 404', async ({
    page,
    request,
    baseURL,
  }) => {
    await addLabSession(page.context(), baseURL!);
    await page.goto('/lab/projects/lab-sample');
    await expect(page.locator('h1')).toHaveText('Lab Sample');
    await expect(page.getByRole('link', { name: '← Lab' })).toHaveAttribute('href', '/lab');
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
    await expect(page.locator('script[type="application/ld+json"]')).toHaveCount(0);

    const token = await sessionToken();
    for (const slug of ['six-layer-ecu', 'nope']) {
      const res = await get(request, `/lab/projects/${slug}`, token);
      expect(res.status(), slug).toBe(404);
      expect(res.headers()['x-robots-tag'], slug).toBe('noindex, nofollow');
    }
  });

  test('a static build is served gated, with its assets, inside the sandboxed frame', async ({
    page,
    request,
    baseURL,
  }) => {
    const token = await sessionToken();
    const bare = await get(request, '/lab/builds/hello', token);
    expect(bare.status()).toBe(308);
    expect(bare.headers()['location']).toBe('/lab/builds/hello/');
    const index = await get(request, '/lab/builds/hello/', token);
    expect(index.status()).toBe(200);
    expect(index.headers()['content-type']).toContain('text/html');
    // The build's own CSP plus the site-wide one (ADR-054); both allow framing by self only.
    expect(index.headers()['content-security-policy']).toContain("frame-ancestors 'self'");
    expect(index.headers()['x-content-type-options']).toBe('nosniff');
    expect(index.headers()['cache-control']).toBe('private, no-store');
    for (const path of [
      '/lab/builds/hello/missing.js',
      '/lab/builds/hello/README.md',
      '/lab/builds/nope/',
      '/lab/builds/hello/%2e%2e/%2e%2e/package.json',
    ]) {
      const res = await get(request, path, token);
      expect([302, 404], path).toContain(res.status());
      expect(await res.text(), path).not.toContain('"dependencies"');
    }

    await addLabSession(page.context(), baseURL!);
    await page.goto('/lab/embed');
    await expect(page.getByText('mounted as an Astro component')).toBeVisible();
    const iframe = page.locator('iframe[title="Hello: sample static build"]');
    await expect(iframe).toHaveAttribute('sandbox', 'allow-scripts allow-forms allow-same-origin');
    const frame = page.frameLocator('iframe[title="Hello: sample static build"]');
    await expect(frame.locator('#status')).toHaveText('Script loaded.');
    await expect(frame.locator('h1')).toHaveCSS('font-size', '20px');
  });

  test('a build-scoped invite opens the build, not the rest of the lab', async ({ request }) => {
    const token = await sessionToken(['/lab/builds/hello']);
    expect((await get(request, '/lab/builds/hello/app.js', token)).status()).toBe(200);
    for (const path of ['/lab', '/lab/embed', '/lab/projects/lab-sample']) {
      expect((await get(request, path, token)).status(), path).toBe(302);
    }
  });

  // The bare lab shell has no site header; the router then swaps in a page that has one. The
  // brand link goes to the home page, which has no router (a full load), so logging out is the
  // way from a lab page to a page with the site header.
  test('leaving the lab for a page with the site header leaves its menu working on a phone', async ({
    page,
    baseURL,
  }) => {
    await addLabSession(page.context(), baseURL!);
    await page.setViewportSize({ width: 360, height: 740 });
    await page.goto('/lab');
    await page.locator('[data-lab-menu-button]').click();
    await page.getByRole('button', { name: /log out/i }).click();
    await expect(page).toHaveURL(/\/lab\/login/);
    const toggle = page.locator('#site-header [data-nav-toggle]');
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    await expect(page.locator('.nav__menu-link').first()).toBeVisible();
  });
});
