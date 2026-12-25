import { describe, expect, it } from 'vitest';
import { board, lamps, span } from '@core/city/card/lamps';
import { citySchema } from '@core/content/cityTypes';
import cityJson from '@content/content.yaml?part=city';

const city = citySchema.parse(cityJson);

describe('the figure in lamps', () => {
  it('can draw every figure the site shows', () => {
    for (const s of city.stats) expect(lamps(s.value), s.value).not.toBeNull();
  });

  it('centres a figure', () => {
    const xs = lamps('80')!.map((l) => l.x);
    expect(Math.min(...xs)).toBe(-Math.max(...xs));
    expect(span('190+')).toBe(23);
  });

  it('says so when it has no drawing for a character', () => expect(lamps('20€')).toBeNull());

  it('shares the lamps of figures of the same length', () => {
    const b = board(['1', '1']);
    expect(b).toHaveLength(lamps('1')!.length);
    expect(b.every((l) => l.lit.join() === '0,1')).toBe(true);
  });
});
