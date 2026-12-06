// The HVS monogram favicon, built from the tokens (phase 10 T6, ADR-046).
import type { APIRoute } from 'astro';
import { renderIconSvg } from '@ui/lib/og';

export const prerender = true;

export const GET: APIRoute = async () =>
  new Response(await renderIconSvg(64), { headers: { 'Content-Type': 'image/svg+xml' } });
