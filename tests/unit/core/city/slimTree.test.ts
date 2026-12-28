import { expect, it } from 'vitest';
import { layout, tips } from '@core/city/halcyon/city/marks/skill-plan';
import { pulled } from '@core/city/halcyon/camera/rig';
import { loadSkills } from '../../helpers/content';

const groups = loadSkills().groups.map((g) => ({
  name: g.label,
  items: g.items.map((i) => i.name.replace(/\s*\([^)]*\)\s*$/, '')),
}));

it('hangs the signs two to a row on a phone, and leaves the wide tree as it was', () => {
  const wide = tips(groups);
  const slim = tips(groups, true);
  expect(slim.map((t) => t.text)).toEqual(wide.map((t) => t.text));
  expect(Math.max(...wide.map((t) => Math.abs(t.x)))).toBe(91);
  for (const t of slim) expect(Math.abs(t.x) + layout(t.text).w / 2).toBeLessThan(64);
  // no sign over another
  for (const side of [-1, 1]) {
    const column = slim.filter((t) => Math.sign(t.x) === side).sort((a, b) => a.y - b.y);
    column.slice(1).forEach((t, i) => {
      expect(t.y - column[i]!.y).toBeGreaterThan(layout(column[i]!.text).h);
    });
  }
});

it('stands back at Skills only, and comes and goes with the flights', () => {
  expect(pulled({ section: 3, flight: 0 })).toBe(1);
  expect(pulled({ section: 2, flight: 0 })).toBe(0);
  expect(pulled({ section: 3, flight: 0.5001 })).toBeCloseTo(0);
  expect(pulled({ section: 3, flight: 0.9999 })).toBeCloseTo(1);
  expect(pulled({ section: 3, flight: 0.0001 })).toBeCloseTo(1);
  expect(pulled({ section: 3, flight: 0.3 })).toBe(0);
});
