/**
 * OG card renderer (ADR-032): Satori lays out the core card (`@core/seo/ogCard`) and draws the
 * text as vector paths with the site's own fonts, then sharp rasterises the SVG to PNG. Runs
 * only at build time, inside the prerendered `/og/[...key].png` route and the icon routes
 * (`/favicon.svg`, `/favicon.ico`, `/apple-touch-icon.png`, `/icons/*.png`).
 */
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import satori from 'satori';
import sharp from 'sharp';
import { iconTree, type IconVariant } from '@core/seo/brandIcon';
import { OG_FONTS, OG_SIZE, ogCard, type OgCardInput } from '@core/seo/ogCard';

const require = createRequire(import.meta.url);
// Satori reads TTF/OTF/WOFF (not WOFF2); Fontsource ships WOFF next to WOFF2.
const font = (spec: string) => readFileSync(require.resolve(spec));

let fonts: Parameters<typeof satori>[1]['fonts'] | undefined;
function loadFonts() {
  fonts ??= [
    {
      name: OG_FONTS.display,
      data: font('@fontsource/chakra-petch/files/chakra-petch-latin-700-normal.woff'),
      weight: 700,
      style: 'normal',
    },
    {
      name: OG_FONTS.mono,
      data: font('@fontsource/jetbrains-mono/files/jetbrains-mono-latin-400-normal.woff'),
      weight: 400,
      style: 'normal',
    },
  ];
  return fonts;
}

export async function renderOgPng(input: OgCardInput): Promise<Buffer> {
  // reason: Satori types its input as a React element; the core tree has the same shape.
  const svg = await satori(ogCard(input) as never, { ...OG_SIZE, fonts: loadFonts() });
  return sharp(Buffer.from(svg)).png({ compressionLevel: 9 }).toBuffer();
}

/** The HVS monogram as SVG (text drawn as paths: no font needed to display it). */
export async function renderIconSvg(size: number, variant: IconVariant = 'tile'): Promise<string> {
  // reason: as above, the core tree stands in for a React element.
  return satori(iconTree(size, variant) as never, {
    width: size,
    height: size,
    fonts: loadFonts(),
  });
}

export async function renderIconPng(size: number, variant: IconVariant = 'tile'): Promise<Buffer> {
  const svg = await renderIconSvg(size, variant);
  return sharp(Buffer.from(svg)).png({ compressionLevel: 9 }).toBuffer();
}
