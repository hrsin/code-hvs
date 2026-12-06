/**
 * Site icons and the web manifest (Brief §15, phase 10 T6). The HVS monogram is an original mark
 * in the site's HUD style: the initials in the display face, cyan on the page ground, with a
 * magenta underscore. Drawn as a Satori element tree (like the OG card) and coloured from the
 * tokens, so favicon, touch icon, manifest icons and `theme-color` can never drift from the theme.
 */
import { tokens } from '@design/generated/tokens';
import { OG_FONTS, type OgNode } from './ogCard';

const c = tokens.color;

/**
 * - `tile`: rounded, bordered, transparent corners (favicons, `any`-purpose manifest icons).
 * - `full`: opaque square, the platform rounds it (apple-touch-icon).
 * - `maskable`: opaque square with the mark inside the 80 % safe zone (Android adaptive icons).
 */
export type IconVariant = 'tile' | 'full' | 'maskable';

export const MONOGRAM = 'HVS';

/** The monogram at `size` px, as a Satori tree. */
export function iconTree(size: number, variant: IconVariant = 'tile'): OgNode {
  const scale = variant === 'maskable' ? 0.72 : 1; // keep the mark well inside the safe circle
  const stroke = Math.max(1, Math.round(size * 0.05));
  const tile = variant === 'tile';
  return {
    type: 'div',
    props: {
      style: {
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        // Satori sizes boxes content-box: the border comes off the canvas size.
        width: tile ? size - 2 * stroke : size,
        height: tile ? size - 2 * stroke : size,
        backgroundColor: c.bg,
        ...(tile
          ? { borderRadius: Math.round(size * 0.18), border: `${stroke}px solid ${c.primary}` }
          : {}),
      },
      children: [
        {
          type: 'div',
          props: {
            style: {
              display: 'flex',
              fontFamily: OG_FONTS.display,
              fontWeight: 700,
              fontSize: Math.round(size * 0.4 * scale),
              lineHeight: 1,
              letterSpacing: -Math.round(size * 0.01),
              color: c.primary,
            },
            children: MONOGRAM,
          },
        },
        {
          type: 'div',
          props: {
            style: {
              width: Math.round(size * 0.34 * scale),
              height: Math.max(1, Math.round(size * 0.05 * scale)),
              marginTop: Math.round(size * 0.05 * scale),
              backgroundColor: c.accent,
            },
          },
        },
      ],
    },
  };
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
