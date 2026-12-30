import { describe, expect, it } from 'vitest';
import { tokens } from '@design/generated/tokens';
import { iconSvg, PNG_ICONS, pngToIco, THEME_COLOR, webManifest } from '@core/seo/brandIcon';

describe('iconSvg', () => {
  const c = tokens.color;
  const rects = (svg: string) =>
    [...svg.matchAll(/<rect x="(\d+)" y="(\d+)" width="(\d+)" height="(\d+)"/g)].map((m) =>
      m.slice(1).map(Number),
    );

  it('draws two uprights and a gold square in token colours; only the tile is rounded', () => {
    const tile = iconSvg(64);
    expect(tile.match(/fill="[^"]+"/g)).toEqual(
      [c['icon-ground'], c['icon-mark'], c['icon-mark'], c['icon-accent']].map(
        (f) => `fill="${f}"`,
      ),
    );
    expect(tile).toContain('rx="14"');
    expect(iconSvg(512, 'full')).not.toContain('rx=');
    expect(iconSvg(512, 'maskable')).not.toContain('rx=');
  });

  it('has every edge on a whole pixel at 16, 32 and 48 px, so tabs show it sharp', () => {
    for (const edge of rects(iconSvg(16)).flat()) expect(edge % 4).toBe(0);
  });

  it('keeps the maskable mark inside the safe circle (80 % of the width)', () => {
    const scale = Number(/scale\(([\d.]+)\)/.exec(iconSvg(512, 'maskable'))![1]);
    const corners = rects(iconSvg(512)).slice(1); // without the ground
    const reach = Math.max(...corners.map(([x, y]) => Math.hypot(32 - x!, 32 - y!)));
    expect(reach * scale).toBeLessThan(0.4 * 64);
  });
});

describe('webManifest', () => {
  it('uses the theme colour (#05040A) and lists every PNG icon with its purpose', () => {
    expect(THEME_COLOR).toBe('#05040A');
    const m = webManifest({ name: 'N', description: 'D' });
    expect(m).toMatchObject({
      name: 'N',
      short_name: 'HVS',
      start_url: '/',
      display: 'standalone',
      theme_color: '#05040A',
      background_color: '#05040A',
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
