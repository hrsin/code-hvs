// POST /lab/profiles/action (ADR-076): every lab profile form. Behind the gate; Astro's
// checkOrigin refuses cross-site posts (as /lab/flags). No database: 503.
import type { APIRoute } from 'astro';
import { handleProfileAction } from '@core/profiles/action';
import { fetchGithub } from '@core/profiles/github';
import { fetchLeetcode } from '@core/profiles/leetcode';
import { refreshProfiles } from '@core/profiles/refresh';
import { LAB_ROOT } from '@core/lab/auth';
import { profileStore } from '@ui/lib/analyticsStore';

export const prerender = false;

export const POST: APIRoute = async ({ request, locals, redirect }) => {
  if (!locals.labSession) return redirect(`${LAB_ROOT}/login`, 303); // the gate already ensures this
  const store = profileStore();
  if (!store) return new Response("Profiles aren't set up yet.", { status: 503 });
  const data = await request.formData().catch(() => null);
  if (!data) return new Response('Bad request', { status: 400 });
  const form: Record<string, string> = {};
  for (const [k, v] of data) if (typeof v === 'string') form[k] = v;
  const now = Date.now();
  const fetchers = { github: fetchGithub, leetcode: fetchLeetcode };
  const result = await handleProfileAction(store, form, now, (id) =>
    refreshProfiles(store, now, fetchers, fetch, id),
  );
  return result.status === 303
    ? redirect(result.location, 303)
    : new Response('Bad request', { status: 400 });
};
