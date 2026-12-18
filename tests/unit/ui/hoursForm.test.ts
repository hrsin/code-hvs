// @vitest-environment node
// Astro's container renders .astro components only outside jsdom.
import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { describe, expect, it } from 'vitest';
import HoursForm from '@ui/lab/HoursForm.astro';
import { SEED_KINDS } from '@core/hours/forms';

describe('HoursForm', () => {
  it('shows the day and each kind, filled in with what was recorded', async () => {
    const container = await AstroContainer.create();
    const html = await container.renderToString(HoursForm, {
      props: {
        day: '2026-12-17',
        today: '2026-12-18',
        kinds: SEED_KINDS,
        values: { coding: 2.5, gaming: null, youtube: null, socials: null, relaxing: 0 },
      },
    });
    expect(html).toMatch(/name="day"[^>]*value="2026-12-17"/);
    expect(html).toMatch(/max="2026-12-18"/);
    expect(html).toMatch(/name="h:coding"[^>]*value="2.5"/);
    expect(html).toMatch(/name="h:relaxing"[^>]*value="0"/);
    expect(html).toMatch(/name="h:gaming"[^>]*>/);
    expect(html).not.toMatch(/name="h:gaming"[^>]*value="[^"]/); // empty box: not recorded
    expect(html).toMatch(/step="0.25"/);
    for (const k of SEED_KINDS) expect(html).toContain(k.name);
  });
});
