// GET /api/theme (ADR-096): the site's default time of day, for visitors who have not chosen one.
// Public, read-only, cached at the edge for a minute. Without a database or the table: night.
import type { APIRoute } from 'astro';
import { themeAnswer } from '@core/settings/theme';
import { settingsStore } from '@ui/lib/analyticsStore';

export const prerender = false;

export const GET: APIRoute = async () => {
  const { body, cache } = await themeAnswer(settingsStore());
  return new Response(JSON.stringify(body), {
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': cache },
  });
};
