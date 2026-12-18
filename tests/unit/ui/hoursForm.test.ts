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

describe('HoursRecent', () => {
  it('draws 14 day columns oldest first, never a missing day as 0 h', async () => {
    const { default: HoursRecent } = await import('@ui/lab/HoursRecent.astro');
    const { recentDays } = await import('@core/hours/recent');
    const recent = recentDays(
      [
        { day: '2026-12-18', kind: 'coding', hours: 4 },
        { day: '2026-12-17', kind: 'coding', hours: 0 },
        { day: '2026-12-10', kind: 'coding', hours: 8 },
      ],
      '2026-12-18',
    );
    const container = await AstroContainer.create();
    const html = await container.renderToString(HoursRecent, {
      props: { recent, day: '2026-12-17' },
    });
    const hrefs = [...html.matchAll(/href="\/lab\/hours\?day=([\d-]+)"/g)].map((m) => m[1]);
    expect(hrefs).toHaveLength(14);
    expect(hrefs[0]).toBe('2026-12-05');
    expect(hrefs[13]).toBe('2026-12-18');
    expect(html).toMatch(/day=2026-12-17"[^>]*aria-current="date"/);
    expect(html).toContain('Friday 18 December: 4 hours');
    expect(html).toContain('Thursday 17 December: 0 hours'); // saved as 0: recorded
    expect(html).toContain('Wednesday 16 December: not recorded');
    expect(html).not.toContain('NaN');
    // 8 h is the top of the shared scale: its column is fully lit, 4 h half.
    expect((html.match(/data-dot="lit"/g) ?? []).length).toBe(6 + 3);
  });
});
