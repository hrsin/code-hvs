// /lab/logout (phase 09 T3, ADR-036): clears the session and flag preview cookies, then returns
// to the login page.
// POST from the lab's logout button; GET also works so a typed or bookmarked URL logs out.
import type { APIRoute } from 'astro';
import { LAB_FLAGS_COOKIE } from '@core/flags';
import { LOGIN_PATH, SESSION_COOKIE } from '@core/lab/gate';

export const prerender = false;

const logout: APIRoute = ({ cookies, redirect }) => {
  cookies.delete(SESSION_COOKIE, { path: '/lab' });
  cookies.delete(LAB_FLAGS_COOKIE, { path: '/lab' }); // flag previews end with the session
  return redirect(LOGIN_PATH, 303);
};

export const GET = logout;
export const POST = logout;
