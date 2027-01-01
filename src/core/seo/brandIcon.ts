/**
 * Site icons and the web manifest (Brief §15, ADR-135). The mark is an H in the colours of the
 * city's signs: two cream uprights and a gold square for the crossbar, flat on dark glass. A plain
 * SVG string coloured from the tokens, so no two icons can drift apart.
 */
import { tokens } from '@design/generated/tokens';

const c = tokens.color;

/**
 * - `tile`: rounded, transparent corners (favicons, `any`-purpose manifest icons).
 * - `full`: opaque square, the platform rounds it (apple-touch-icon).
 * - `maskable`: opaque square with the mark inside the 80 % safe zone (Android adaptive icons).
 */
export type IconVariant = 'tile' | 'full' | 'maskable';

/** The short name under the icon on a home screen. */
export const MONOGRAM = 'HVS';

/** Side of the drawing. The mark sits on a grid of 4, which is whole pixels at 16, 32 and 48 px. */
const GRID = 64;
const MASKABLE_SCALE = 0.8;

const rect = (x: number, y: number, w: number, h: number, fill: string, extra = '') =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}"${extra} fill="${fill}"/>`;

/** The icon at `size` px, as an SVG document. */
export function iconSvg(size: number, variant: IconVariant = 'tile'): string {
  const mark =
    rect(16, 12, 8, 40, c['icon-mark']) +
    rect(40, 12, 8, 40, c['icon-mark']) +
    rect(28, 28, 8, 8, c['icon-accent']);
  const inset = (GRID * (1 - MASKABLE_SCALE)) / 2;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${GRID} ${GRID}" width="${size}" height="${size}">` +
    rect(0, 0, GRID, GRID, c['icon-ground'], variant === 'tile' ? ' rx="14"' : '') +
    (variant === 'maskable'
      ? `<g transform="translate(${inset} ${inset}) scale(${MASKABLE_SCALE})">${mark}</g>`
      : mark) +
    '</svg>'
  );
}

/** The PNG icons the build emits, and where (sizes per the manifest / iOS conventions). */
export const PNG_ICONS = [
  { name: 'icon-192', size: 192, variant: 'tile' },
  { name: 'icon-512', size: 512, variant: 'tile' },
  { name: 'maskable-512', size: 512, variant: 'maskable' },
] as const satisfies readonly { name: string; size: number; variant: IconVariant }[];
export const APPLE_TOUCH_SIZE = 180;
/** Sizes packed into `/favicon.ico` (legacy browsers, bookmarks, some crawlers). */
export const ICO_SIZES = [16, 32, 48] as const;

/** `theme-color` and the manifest's colours: the page ground, so browser chrome blends in. */
export const THEME_COLOR = c.bg;

export interface ManifestInput {
  name: string;
  /** Profile tagline: what the site is. */
  description: string;
}

export function webManifest({ name, description }: ManifestInput) {
  return {
    name,
    short_name: MONOGRAM,
    description,
    lang: 'en',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    background_color: THEME_COLOR,
    theme_color: THEME_COLOR,
    icons: PNG_ICONS.map(({ name: file, size, variant }) => ({
      src: `/icons/${file}.png`,
      sizes: `${size}x${size}`,
      type: 'image/png',
      purpose: variant === 'maskable' ? 'maskable' : 'any',
    })),
  };
}

/**
 * Pack PNG images into an ICO container (PNG-in-ICO, supported by every browser since IE Vista
 * era): a 6-byte header, one 16-byte directory entry per image, then the PNG data.
 */
export function pngToIco(
  images: readonly { size: number; png: Uint8Array }[],
): Uint8Array<ArrayBuffer> {
  const headerSize = 6 + 16 * images.length;
  const total = headerSize + images.reduce((n, i) => n + i.png.length, 0);
  const out = new Uint8Array(total);
  const view = new DataView(out.buffer);
  view.setUint16(0, 0, true); // reserved
  view.setUint16(2, 1, true); // type: icon
  view.setUint16(4, images.length, true);
  let offset = headerSize;
  images.forEach(({ size, png }, i) => {
    const at = 6 + 16 * i;
    view.setUint8(at, size >= 256 ? 0 : size); // 0 means 256
    view.setUint8(at + 1, size >= 256 ? 0 : size);
    view.setUint8(at + 2, 0); // palette colours
    view.setUint8(at + 3, 0); // reserved
    view.setUint16(at + 4, 1, true); // colour planes
    view.setUint16(at + 6, 32, true); // bits per pixel
    view.setUint32(at + 8, png.length, true);
    view.setUint32(at + 12, offset, true);
    out.set(png, offset);
    offset += png.length;
  });
  return out;
}
