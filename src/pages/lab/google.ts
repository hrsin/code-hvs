// GET /lab/google (fix list 5a, ADR-074): starts "Sign in with Google". Rules: @core/lab/google.
import type { APIRoute } from 'astro';
import {
  googleReady,
  GOOGLE_FAILED_PATH,
  GOOGLE_STATE_COOKIE,
  startGoogle,
} from '@core/lab/google';
import { privateSettings } from '@ui/lib/private';

export const prerender = false;

export const GET: APIRoute = async ({ url, cookies, redirect }) => {
  const { lab, google } = privateSettings();
  if (!googleReady(google) || !lab.secret) return redirect(GOOGLE_FAILED_PATH, 303);
  const start = await startGoogle(
    { next: url.searchParams.get('next'), origin: url.origin },
    { clientId: google.clientId!, secret: lab.secret },
  );
  cookies.set(GOOGLE_STATE_COOKIE, start.cookie.value, start.cookie.options);
  return redirect(start.location, 303);
};
