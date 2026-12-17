import { describe, expect, it } from 'vitest';
import { edge, glass, keen, shut, strip, wide, type Frame } from '@core/city/menu/spine';

const desk: Frame = { w: 1440, h: 900, small: false };
const phone: Frame = { w: 360, h: 740, small: true };
/** every coordinate of a path, as pairs */
const points = (d: string) =>
  (d.match(/-?[\d.]+/g) ?? []).reduce<number[][]>((all, v, i) => {
    if (i % 2) all.at(-1)!.push(+v);
    else all.push([+v]);
    return all;
  }, []);

describe('the menu’s glass', () => {
  it.each([desk, phone])('stays inside the window, at rest, pointed at and open', (f) => {
    for (const s of [shut(f), keen(f), wide(f)])
      for (const [x, y] of points(glass(s, f, f.w))) {
        expect(x).toBeGreaterThanOrEqual(0);
        expect(x).toBeLessThanOrEqual(f.w);
        expect(y).toBeGreaterThanOrEqual(0);
        expect(y).toBeLessThanOrEqual(f.h);
      }
  });

  it('is one path of the same parts in every state, so it can turn into any other', () => {
    const parts = (d: string) => d.replace(/[-\d. ]+/g, ' ');
    expect(parts(edge(shut(desk), desk, 1440))).toBe(parts(edge(wide(desk), desk, 1440)));
  });

  it('stands out from the strip by d', () => {
    const left = Math.min(...points(edge(shut(desk), desk, 100)).map(([x]) => x!));
    expect(left).toBe(100 - strip(desk) - shut(desk).d);
  });

  it('fills a phone but leaves the strip’s width free', () => {
    expect(wide(phone).d).toBe(360 - 7 - 7);
    expect(wide(desk).d).toBe(700);
  });
});
