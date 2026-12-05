// GET /lab/invite?token=… (phase 09 T3, ADR-036): a signed invite becomes a scoped session, then
// a redirect without the token. Invites are minted only by `scripts/make-invite.ts`, never here.
import type { APIRoute } from 'astro';
import { getSecret } from 'astro:env/server';
import { redeemInvite } from '@core/lab/access';
import { SESSION_COOKIE } from '@core/lab/gate';

export const prerender = false;

export const GET: APIRoute = async ({ url, cookies, redirect }) => {
  const result = await redeemInvite(url.searchParams.get('token'), getSecret('LAB_SECRET'));
  if (result.ok) cookies.set(SESSION_COOKIE, result.session.token, result.session.options);
  return redirect(result.location, 303);
};
