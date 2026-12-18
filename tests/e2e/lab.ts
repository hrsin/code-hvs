/**
 * Test-only lab secrets (never used anywhere else) and a signed session cookie for specs that
 * open `/lab/**`. The Playwright web server gets the same values through its env.
 */
import type { BrowserContext } from '@playwright/test';
import { signInvite, signSession } from '../../src/core/lab/auth';

export const TEST_LAB_ENV = {
  LAB_SECRET: 'e2e-only-lab-secret-not-for-production-0001',
  LAB_PASSWORD: 'e2e-only-password',
  LAB_USER: 'e2e-owner',
  /** Made-up Google sign-in settings: the button shows; Google is never actually reached. */
  LAB_GOOGLE_EMAIL: 'owner@example.com',
  GOOGLE_CLIENT_ID: 'e2e.apps.googleusercontent.com',
  GOOGLE_CLIENT_SECRET: 'e2e-only',
  /** `hashPassword(LAB_PASSWORD, { iterations: 1000 })`: quick, for tests only. */
  LAB_PASSWORD_HASH:
    'pbkdf2-sha256$1000$fgsr7lwhOkvSzUealiYNuA$b2jqvoeRW63TnjcYzWI10nCEhIZZpkP5waLCQlq76zw',
} as const;

const HOUR = 60 * 60 * 1000;

/**
 * WebKit drops `Secure` cookies on plain-http localhost (Chromium and Firefox treat localhost as
 * secure). The lab session is Secure by design and production is HTTPS, so specs that need a lab
 * session skip WebKit-based projects (desktop Safari, iPhone) here; Chromium covers them.
 */
export const NO_SECURE_COOKIES_ON_HTTP = 'WebKit ignores Secure cookies on http://localhost';
export const dropsSecureCookies = ({ browserName }: { browserName: string }) =>
  browserName === 'webkit';

export async function sessionToken(scope: string[] = ['/lab'], ttl = HOUR): Promise<string> {
  const now = Date.now();
  return signSession({ iat: now, exp: now + ttl, scope }, TEST_LAB_ENV.LAB_SECRET);
}

export async function inviteToken(scope: string[], ttl = HOUR): Promise<string> {
  return signInvite({ exp: Date.now() + ttl, scope }, TEST_LAB_ENV.LAB_SECRET);
}

/** The cookie as the gate sets it (httpOnly, Secure, Lax, Path=/lab). */
export async function addLabSession(
  context: BrowserContext,
  baseURL: string,
  value?: string,
): Promise<void> {
  const { hostname } = new URL(baseURL);
  await context.addCookies([
    {
      name: 'lab_session',
      value: value ?? (await sessionToken()),
      domain: hostname,
      path: '/lab',
      httpOnly: true,
      secure: true,
      sameSite: 'Lax',
    },
  ]);
}
