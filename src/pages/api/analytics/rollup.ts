// GET /api/analytics/rollup (ADR-075): the daily summary job; it also takes the day's profile
// snapshots (ADR-076). Vercel's schedule sends
// `Authorization: Bearer <CRON_SECRET>`; anything else gets 401 before any work.
import type { APIRoute } from 'astro';
import { runRollup } from '@core/analytics/rollup';
import { timingSafeEqual } from '@core/lab/auth';
import { fetchGithub } from '@core/profiles/github';
import { fetchLeetcode } from '@core/profiles/leetcode';
import { refreshProfiles } from '@core/profiles/refresh';
import { analyticsStore, profileStore } from '@ui/lib/analyticsStore';
import { privateSettings } from '@ui/lib/private';

export const prerender = false;

const bytes = (s: string) => new TextEncoder().encode(s);

export const GET: APIRoute = async ({ request }) => {
  const secret = privateSettings().analytics.cronSecret?.trim();
  const given = request.headers.get('authorization') ?? '';
  if (!secret || secret.length < 16 || !timingSafeEqual(bytes(given), bytes(`Bearer ${secret}`))) {
    return new Response('Unauthorized', { status: 401, headers: { 'Cache-Control': 'no-store' } });
  }
  const store = analyticsStore();
  if (!store) return new Response(null, { status: 204 });
  const now = Date.now();
  // profiles first and caught: a profile problem must not stop the analytics summary
  const profiles = await refreshProfiles(
    profileStore()!,
    now,
    { github: fetchGithub, leetcode: fetchLeetcode },
    fetch,
  ).catch(() => 'failed' as const);
  const rollup = await runRollup(store, now);
  return new Response(JSON.stringify({ ...rollup, profiles }), {
    status: 200,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
  });
};
