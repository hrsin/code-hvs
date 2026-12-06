// Web-manifest icons (192, 512, maskable 512), built from the tokens (ADR-046).
import type { APIRoute, GetStaticPaths } from 'astro';
import { PNG_ICONS, type IconVariant } from '@core/seo/brandIcon';
import { renderIconPng } from '@ui/lib/og';

export const prerender = true;

export const getStaticPaths = (() =>
  PNG_ICONS.map(({ name, size, variant }) => ({
    params: { name },
    props: { size, variant },
  }))) satisfies GetStaticPaths;

interface Props {
  size: number;
  variant: IconVariant;
}

export const GET: APIRoute<Props> = async ({ props }) =>
  new Response(new Uint8Array(await renderIconPng(props.size, props.variant)), {
    headers: { 'Content-Type': 'image/png' },
  });
