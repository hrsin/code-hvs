// GET /api/activity (ADR-077): the owner's recorded hours for the About page chart. Public and
// read-only; cached at the edge for 10 minutes. Without a database, or if it fails: no hours.
import type { APIRoute } from 'astro';
import { EMPTY_PAYLOAD, hoursPayload } from '@core/hours/payload';
import { hoursStore } from '@ui/lib/analyticsStore';

export const prerender = false;

const json = (body: unknown, cache: string) =>
  new Response(JSON.stringify(body), {
    status: 200,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': cache },
  });

export const GET: APIRoute = async () => {
  try {
    return json(
      await hoursPayload(hoursStore(), Date.now()),
      'public, s-maxage=600, stale-while-revalidate=3600',
    );
  } catch (error) {
    console.warn(`[hours] payload failed: ${(error as Error).name}`);
    return json(EMPTY_PAYLOAD, 'no-store');
  }
};
