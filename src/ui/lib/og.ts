/**
 * OG card renderer (ADR-032): Satori lays out the core card (`@core/seo/ogCard`) and draws the
 * text as vector paths with the site's own fonts, then sharp rasterises the SVG to PNG. Runs
 * only at build time, inside the prerendered `/og/[...key].png` route. The icon routes
 * (`/favicon.ico`, `/apple-touch-icon.png`, `/icons/*.png`) use sharp here too.
 */
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import satori from 'satori';
import sharp from 'sharp';
import { iconSvg, type IconVariant } from '@core/seo/brandIcon';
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
      data: font('@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-400-normal.woff'),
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

/** The site icon (`iconSvg`) as a PNG of `size` px. */
export async function renderIconPng(size: number, variant: IconVariant = 'tile'): Promise<Buffer> {
  return sharp(Buffer.from(iconSvg(size, variant)))
    .png({ compressionLevel: 9 })
    .toBuffer();
}
