// Validates the real role files and pins them to the resume (bullet counts 4 / 4 / 3).
import { describe, expect, it } from 'vitest';
import { experienceSchema } from '@core/content/types';

const files = import.meta.glob('/src/content/experience/*.json', {
  eager: true,
  import: 'default',
});
const roles = Object.values(files).map((f) => experienceSchema.parse(f));
const byAnchor = Object.fromEntries(roles.map((r) => [r.anchor, r]));

describe('experience content', () => {
  it('has exactly the three resume roles at Orion Racing India', () => {
    expect(Object.keys(byAnchor).sort()).toEqual(['bms', 'daq', 'lead']);
    expect(roles.every((r) => r.org === 'Orion Racing India')).toBe(true);
  });

  it('bullet counts match the resume (4 / 4 / 3)', () => {
    expect(byAnchor.lead!.bullets).toHaveLength(4);
    expect(byAnchor.daq!.bullets).toHaveLength(4);
    expect(byAnchor.bms!.bullets).toHaveLength(3);
  });

  it('periods match the resume', () => {
    expect(byAnchor.lead!.period).toEqual({ start: '2025-03', end: '2026-09' });
    expect(byAnchor.daq!.period).toEqual({ start: '2024-04', end: '2025-01' });
    expect(byAnchor.bms!.period).toEqual({ start: '2023-09', end: '2024-04' });
  });

  it('every highlight figure appears in a bullet (no invented numbers)', () => {
    for (const r of roles) {
      const text = r.bullets.join(' ');
      for (const m of r.metrics) expect(text, `${r.anchor}: ${m.value}`).toContain(m.value);
    }
  });
});
