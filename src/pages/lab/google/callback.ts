// GET /lab/google/callback (fix list 5a, ADR-074): Google sends the owner back here. The state
// cookie is cleared whatever happens, so the same answer can't be used twice.
import type { APIRoute } from 'astro';
import {
  finishGoogle,
  googleReady,
  GOOGLE_FAILED_PATH,
  GOOGLE_STATE_COOKIE,
} from '@core/lab/google';
import { SESSION_COOKIE } from '@core/lab/gate';
import { loginLimiter } from '@ui/lab/loginLimiter';
import { privateSettings } from '@ui/lib/private';

export const prerender = false;

export const GET: APIRoute = async ({ url, cookies, redirect, clientAddress }) => {
  const cookie = cookies.get(GOOGLE_STATE_COOKIE)?.value;
  cookies.delete(GOOGLE_STATE_COOKIE, { path: '/lab' });
  const { lab, google } = privateSettings();
  if (!googleReady(google) || !lab.secret) {
    console.warn(
      '[lab] Google sign-in refused: not set up (LAB_GOOGLE_EMAIL, GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, LAB_SECRET)',
    );
    return redirect(GOOGLE_FAILED_PATH, 303);
  }
  const result = await finishGoogle(
    { query: url.searchParams, cookie, origin: url.origin, ip: clientAddress || 'unknown' },
    {
      clientId: google.clientId!,
      clientSecret: google.clientSecret!,
      email: google.email!,
      secret: lab.secret,
      limiter: loginLimiter,
    },
  );
  if (!result.ok) {
    // The visitor sees one message; the log says which step failed, never a value.
    console.warn(`[lab] Google sign-in refused: ${result.reason ?? `status ${result.status}`}`);
    return redirect(result.location ?? GOOGLE_FAILED_PATH, 303);
  }
  cookies.set(SESSION_COOKIE, result.session.token, result.session.options);
  return redirect(result.location, 303);
};
