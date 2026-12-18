/**
 * The lab gate (phase 09 T2) against the production build: strangers are redirected with a
 * safe `next`, a signed session gets in (only within its scope), a tampered or foreign cookie
 * is refused and cleared, and every lab response is noindex / private no-store / no-referrer.
 * Login itself arrives in T3; here the session cookie is signed with the test secret.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { test as plain, expect, type APIRequestContext } from '@playwright/test';
import {
  addLabSession,
  inviteToken,
  sessionToken,
  dropsSecureCookies,
  NO_SECURE_COOKIES_ON_HTTP,
} from './lab';

const LAB_HEADERS = {
  'x-robots-tag': 'noindex, nofollow',
  'cache-control': 'private, no-store',
  'referrer-policy': 'no-referrer',
};
const LAB_ROUTES = ['/lab', '/lab/ui', '/lab/embed'];

const get = (request: APIRequestContext, path: string, cookie?: string) =>
  request.get(path, {
    maxRedirects: 0,
    headers: cookie ? { cookie: `lab_session=${cookie}` } : {},
  });

plain.describe('without a session', () => {
  for (const path of LAB_ROUTES) {
    plain(`${path} redirects to the login page with a safe next`, async ({ request }) => {
      const res = await get(request, path);
      expect(res.status()).toBe(302);
      const expected =
        path === '/lab' ? '/lab/login' : `/lab/login?next=${encodeURIComponent(path)}`;
      expect(res.headers()['location']).toBe(expected);
      expect(res.headers()).toMatchObject(LAB_HEADERS);
      expect(await res.text()).not.toMatch(/Lab Sample|UI lab|Scene lab/);
    });
  }

  plain('a browser lands on the login route, not the lab page', async ({ page }) => {
    await page.goto('/lab/ui');
    expect(new URL(page.url()).pathname).toBe('/lab/login');
    expect(new URL(page.url()).searchParams.get('next')).toBe('/lab/ui');
    await expect(page.getByText('UI lab', { exact: true })).toHaveCount(0);
  });

  plain('no lab page is served as a static file', async ({ request }) => {
    for (const path of ['/lab/index.html', '/lab/ui/index.html', '/lab/ui.html']) {
      const res = await get(request, path);
      expect(res.status(), path).not.toBe(200);
    }
  });
});

plain.describe('with a session', () => {
  plain('an owner session opens every lab route, with the lab headers', async ({ request }) => {
    const token = await sessionToken();
    for (const path of LAB_ROUTES) {
      const res = await get(request, path, token);
      expect(res.status(), path).toBe(200);
      expect(res.headers()).toMatchObject(LAB_HEADERS);
    }
  });

  plain(
    'in the browser: the cookie gets the page, and the page says noindex',
    async ({ page, baseURL, browserName }) => {
      // The lab session cookie is Secure; see tests/e2e/lab.ts.
      plain.skip(dropsSecureCookies({ browserName }), NO_SECURE_COOKIES_ON_HTTP);
      await addLabSession(page.context(), baseURL!);
      await page.goto('/lab/ui');
      await expect(page.locator('h1')).toHaveText('UI lab');
      await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
    },
  );

  plain('a scoped session opens its prefix only', async ({ request }) => {
    const token = await sessionToken(['/lab/ui']);
    expect((await get(request, '/lab/ui', token)).status()).toBe(200);
    for (const path of ['/lab', '/lab/embed']) {
      const res = await get(request, path, token);
      expect(res.status(), path).toBe(302);
      expect(res.headers()['location']).toMatch(/^\/lab\/login/);
    }
  });
});

plain.describe('bad cookies', () => {
  plain(
    'tampered, foreign-secret and expired sessions are refused and cleared',
    async ({ request }) => {
      const good = await sessionToken(['/lab/ui']);
      const [body, sig] = good.split('.') as [string, string];
      const claims = JSON.parse(Buffer.from(body, 'base64url').toString());
      claims.scope = ['/lab'];
      const widened = `${Buffer.from(JSON.stringify(claims)).toString('base64url')}.${sig}`;
      const { signSession } = await import('../../src/core/lab/auth');
      const now = Date.now();
      const foreign = await signSession(
        { iat: now, exp: now + 3600_000, scope: ['/lab'] },
        'some-other-secret-0123456789-abcdefghij',
      );
      const expired = await signSession(
        { iat: now - 7200_000, exp: now - 3600_000, scope: ['/lab'] },
        'e2e-only-lab-secret-not-for-production-0001',
      );
      for (const [name, token] of Object.entries({ widened, foreign, expired, junk: 'abc.def' })) {
        const res = await get(request, '/lab', token);
        expect(res.status(), name).toBe(302);
        expect(res.headers()['location'], name).toBe('/lab/login');
        expect(res.headers()['set-cookie'], name).toMatch(/lab_session=;|lab_session=deleted/);
        expect(res.headers()['set-cookie'], name).toMatch(/Path=\/lab/);
      }
    },
  );

  plain('odd lab paths never open a lab page or redirect off the lab', async ({ request }) => {
    const odd = [
      '/lab//evil.example',
      '/lab/%2e%2e/projects', // the static server resolves this to the public /projects
      '/lab/%2F%2Fevil',
      '/lab/%2e%2e/lab/ui',
      '/lab/ui/%2e%2e/scene',
    ];
    for (const path of odd) {
      const res = await get(request, path);
      if (res.status() === 404) continue; // no route matched: nothing opened, nowhere sent
      if (res.status() === 200) {
        // Only a public page may answer: no lab headers, no lab content.
        expect(res.headers()['x-robots-tag'], path).toBeUndefined();
        expect(await res.text(), path).not.toMatch(/Lab Sample|UI lab|Scene lab/);
        continue;
      }
      expect(res.status(), path).toBe(302);
      const location = res.headers()['location'] ?? '';
      expect(location, path).toMatch(/^\/lab\/login(\?next=%2Flab(%2F|$)|$)/);
      expect(decodeURIComponent(location), path).not.toMatch(/evil|\.\./);
    }
  });
});

plain('public pages are untouched by the gate', async ({ request }) => {
  const res = await request.get('/projects');
  expect(res.status()).toBe(200);
  expect(res.headers()['x-robots-tag']).toBeUndefined();
});

plain.describe('security review (T9)', () => {
  plain('casing and encoding variants never open a lab page', async ({ request }) => {
    const token = await sessionToken();
    for (const path of ['/LAB', '/Lab/ui', '/LAB/projects/lab-sample', '/LAB/builds/hello/']) {
      // Even with an owner session: a variant is not a lab path, so it is a 404.
      const res = await get(request, path, token);
      expect(res.status(), path).toBe(404);
      expect(await res.text(), path).not.toMatch(/Lab Sample|UI lab|Hello/);
    }
    // Percent-encoded letters: the front server may 404 them (the local one does) or hand the
    // decoded path to the function, which gates it like any other. Never a lab page.
    for (const path of ['/%6Cab/ui', '/l%61b/projects/lab-sample']) {
      const res = await get(request, path);
      expect([302, 404], path).toContain(res.status());
      if (res.status() === 302) {
        expect(res.headers()['location'], path).toMatch(/^\/lab\/login\?next=%2Flab%2F/);
      }
      expect(await res.text(), path).not.toMatch(/Lab Sample|UI lab/);
    }
  });
});

plain.describe('invited guests (lab redesign)', () => {
  /** The first project file marked `visibility: lab`, found the way the site's content does. */
  const firstLabSlug = (): string => {
    const dir = 'src/content/projects';
    const file = readdirSync(dir)
      .filter((f) => f.endsWith('.md') && f !== 'README.md')
      .sort()
      .find((f) => /^visibility:\s*lab\s*$/m.test(readFileSync(`${dir}/${f}`, 'utf8')));
    if (!file) throw new Error('no lab project in src/content/projects');
    return file.replace(/\.md$/, '');
  };

  plain('the project page HTML has no menu and no sign-in details', async ({ request }) => {
    const slug = firstLabSlug();
    // Arrive the way a guest does: redeem an invite scoped to this one project.
    const invite = await request.get(
      `/lab/invite?token=${await inviteToken([`/lab/projects/${slug}`])}`,
      {
        maxRedirects: 0,
      },
    );
    expect(invite.status()).toBe(303);
    const token = /lab_session=([^;]+)/.exec(invite.headers()['set-cookie'] ?? '')?.[1];
    expect(token).toBeTruthy();
    const res = await get(request, `/lab/projects/${slug}`, token!);
    expect(res.status()).toBe(200);
    const html = await res.text();
    expect(html).toContain('<h1');
    expect(html).not.toMatch(/aria-label="Lab"/);
    expect(html).not.toMatch(/Signed in with|Google sign-in/);
    // Owner-only pages stay closed to the same session.
    const analytics = await get(request, '/lab/analytics', token!);
    expect(analytics.status()).toBe(302);
    expect(analytics.headers()['location']).toMatch(/^\/lab\/login/);
  });
});
