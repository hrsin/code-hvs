import { describe, expect, it } from 'vitest';
import { tokens } from '@design/generated/tokens';
import {
  iconTree,
  MONOGRAM,
  PNG_ICONS,
  pngToIco,
  THEME_COLOR,
  webManifest,
} from '@core/seo/brandIcon';

type Node = { props: { style?: Record<string, unknown>; children?: unknown } };

describe('iconTree', () => {
  it('draws the monogram in token colours; only the tile is rounded and bordered', () => {
    const tile = iconTree(64) as Node;
    expect(tile.props.style).toMatchObject({
      width: 64 - 2 * 3, // content-box: minus the 3px border
      height: 64 - 2 * 3,
      backgroundColor: tokens.color.bg,
      borderRadius: 12,
    });
    const [text, bar] = tile.props.children as Node[];
    expect(text!.props.children).toBe(MONOGRAM);
    expect(text!.props.style).toMatchObject({ color: tokens.color.primary });
    expect(bar!.props.style).toMatchObject({ backgroundColor: tokens.color.accent });
    for (const variant of ['full', 'maskable'] as const) {
      const style = (iconTree(512, variant) as Node).props.style!;
      expect(style.borderRadius).toBeUndefined();
      expect(style.border).toBeUndefined();
    }
  });

  it('shrinks the mark into the safe zone for maskable icons; strokes never vanish', () => {
    const size = (v: 'tile' | 'maskable') =>
      ((iconTree(512, v) as Node).props.children as Node[])[0]!.props.style!.fontSize as number;
    expect(size('maskable')).toBeLessThan(size('tile') * 0.8);
    const tiny = iconTree(16) as Node;
    expect(tiny.props.style!.border).toMatch(/^1px /);
  });
});

describe('webManifest', () => {
  it('uses the theme colour (#07080B) and lists every PNG icon with its purpose', () => {
    expect(THEME_COLOR).toBe('#07080B');
    const m = webManifest({ name: 'N', description: 'D' });
    expect(m).toMatchObject({
      name: 'N',
      short_name: 'HVS',
      start_url: '/',
      display: 'standalone',
      theme_color: '#07080B',
      background_color: '#07080B',
    });
    expect(m.icons).toHaveLength(PNG_ICONS.length);
    expect(m.icons.map((i) => i.purpose)).toEqual(['any', 'any', 'maskable']);
    expect(m.icons[1]).toEqual({
      src: '/icons/icon-512.png',
      sizes: '512x512',
      type: 'image/png',
      purpose: 'any',
    });
  });
});

describe('pngToIco', () => {
  it('writes a valid ICO directory pointing at each embedded PNG', () => {
    const a = new Uint8Array([1, 2, 3]);
    const b = new Uint8Array([4, 5]);
    const ico = pngToIco([
      { size: 16, png: a },
      { size: 256, png: b },
    ]);
    const v = new DataView(ico.buffer);
    expect([v.getUint16(0, true), v.getUint16(2, true), v.getUint16(4, true)]).toEqual([0, 1, 2]);
    // Entry 1: 16×16, 32 bpp, 3 bytes at offset 6 + 32.
    expect([
      ico[6],
      ico[7],
      v.getUint16(12, true),
      v.getUint32(14, true),
      v.getUint32(18, true),
    ]).toEqual([16, 16, 32, 3, 38]);
    // Entry 2: 256 is stored as 0; data follows the first image.
    expect([ico[22], ico[23], v.getUint32(30, true), v.getUint32(34, true)]).toEqual([0, 0, 2, 41]);
    expect([...ico.slice(38)]).toEqual([1, 2, 3, 4, 5]);
  });
});
