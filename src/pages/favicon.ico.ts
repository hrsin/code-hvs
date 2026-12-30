// Legacy favicon: the H mark at 16/32/48 px packed as PNG-in-ICO (ADR-046, ADR-135).
import type { APIRoute } from 'astro';
import { ICO_SIZES, pngToIco } from '@core/seo/brandIcon';
import { renderIconPng } from '@ui/lib/og';

export const prerender = true;

export const GET: APIRoute = async () => {
  const images = await Promise.all(
    ICO_SIZES.map(async (size) => ({ size, png: new Uint8Array(await renderIconPng(size)) })),
  );
  return new Response(pngToIco(images), { headers: { 'Content-Type': 'image/x-icon' } });
};
