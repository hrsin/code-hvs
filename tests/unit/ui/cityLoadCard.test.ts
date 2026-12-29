// @vitest-environment node
/** ADR-120: the states of "What takes time to load". */
import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { describe, expect, it } from 'vitest';
import CityLoad from '@ui/lab/analytics/glass/CityLoad.astro';
import { cityFigures } from '@core/analytics/cityFigures';
import type { CityLoads } from '@core/analytics/cityLoads';

async function render(inRange: CityLoads, ever = inRange): Promise<string> {
  const container = await AstroContainer.create();
  const html = await container.renderToString(CityLoad, {
    props: { city: cityFigures(inRange, ever) },
  });
  return html.replace(/\s+/g, ' ');
}
const device = (loads: number, left = 0) => ({
  loads,
  left,
  hist: { total: { 60: loads }, build: { 50: loads }, sky: { 30: loads } },
});

describe('CityLoad', () => {
  it('says that nothing was measured, and since when it counts', async () => {
    const none = await render({});
    expect(none).toContain('No loads of the 3D city measured yet.');
    expect(none).not.toContain('Counting began');
    const quiet = await render({}, { since: '2026-12-27' });
    expect(quiet).toContain('measured in this range. Counting began on 27 Dec 2026.');
    expect(quiet).not.toMatch(/<table|<ol/);
  });

  it('says when there are too few loads, without bars', async () => {
    const html = await render({ since: '2026-12-27', devices: { phone: device(3, 2) } });
    expect(html).toContain('Too few loads yet: 3 of the 5 needed.');
    expect(html).toContain('Too few loads yet: 0 of the 5 needed.');
    expect(html).toContain('2 left before the city appeared');
    expect(html).not.toContain('<table');
  });

  it('shows both devices, slowest stage first, and a table that says the same', async () => {
    const html = await render({
      since: '2026-12-27',
      devices: { phone: device(6), desktop: device(9), tablet: device(1) },
    });
    const order = [...html.matchAll(/data-stage="(\w+)"/g)].map((m) => m[1]);
    expect(order).toEqual(['build', 'sky']); // the others were not recorded: no row, no 0
    expect(html).toContain('Median time of each loading stage');
    expect(html).toMatch(/<th scope="row"[^>]*>Building the city<\/th>/);
    expect(html).toContain('Frame rate not recorded yet');
    expect(html).toContain('Tablets are left out of the bars (1 load measured).');
    expect(html).not.toMatch(/>0 ms|NaN/);
  });
});
