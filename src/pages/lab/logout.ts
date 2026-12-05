// /lab/logout (phase 09 T3, ADR-036): clears the session cookie and returns to the login page.
// POST from the lab's logout button; GET also works so a typed or bookmarked URL logs out.
import type { APIRoute } from 'astro';
import { LOGIN_PATH, SESSION_COOKIE } from '@core/lab/gate';

export const prerender = false;

const logout: APIRoute = ({ cookies, redirect }) => {
  cookies.delete(SESSION_COOKIE, { path: '/lab' });
  return redirect(LOGIN_PATH, 303);
};

export const GET = logout;
export const POST = logout;
