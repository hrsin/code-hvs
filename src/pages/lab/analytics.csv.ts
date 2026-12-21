/**
 * /lab/analytics.csv (ADR-080): the analytics page's figures for `?range=` as a CSV download.
 * Behind the lab gate like every `/lab/**` route (the middleware adds noindex and no-store).
 * 404 when analytics is not set up, 503 when the database does not answer.
 */
import type { APIRoute } from 'astro';
import { dashboardRows, toCsv } from '@core/analytics/csv';
import { loadDashboard, parseRange, wantsSample } from '@ui/lib/analyticsDashboard';

export const prerender = false;

export const GET: APIRoute = async ({ url }) => {
  const range = parseRange(url.searchParams.get('range'));
  const loaded = await loadDashboard(range, wantsSample(url));
  if (loaded.state === 'off') return new Response('Analytics is not set up.', { status: 404 });
  if (loaded.state === 'failed') return new Response('Try again in a minute.', { status: 503 });
  const now = new Date();
  const day = now.toISOString().slice(0, 10);
  const name = `code-hvs-analytics-${range}-${day}${loaded.sample ? '-sample' : ''}.csv`;
  const body = toCsv(dashboardRows(loaded.dashboard, { range, generatedAt: now.toISOString() }));
  return new Response(body, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="${name}"`,
    },
  });
};
