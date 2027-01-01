import {
  readSections,
  SECTION_IDS,
  sectionAnchor,
  sectionOpacity,
  TOTAL,
} from '@core/city/engine/timeline';
import { describe, expect, it } from 'vitest';
import { midFlight } from '../../helpers/way';

const pairs = SECTION_IDS.slice(1).map((id, i) => ({ id, from: i, to: i + 1 }));

describe('readSections', () => {
  it('names the section at rest, with its card in full and no other', () => {
    const out: number[] = [];
    SECTION_IDS.forEach((id, i) => {
      expect(readSections(sectionAnchor(i), out), id).toBe(i);
      expect(out, id).toHaveLength(SECTION_IDS.length);
      expect(out[i], id).toBe(1);
      expect(Math.max(...out.filter((_, k) => k !== i)), id).toBe(0);
    });
  });

  it('goes over to the nearer end of a flight', () => {
    for (const { id, from, to } of pairs) {
      const [a, b] = [sectionAnchor(from), sectionAnchor(to)];
      expect(readSections(a + (b - a) * 0.3, []), id).toBe(from);
      expect(readSections(a + (b - a) * 0.8, []), id).toBe(to);
    }
  });
});

describe('the timeline', () => {
  it('has the sections in order, within its length', () => {
    expect(sectionAnchor(0)).toBe(0);
    for (const { from, to } of pairs)
      expect(sectionAnchor(to)).toBeGreaterThan(sectionAnchor(from) + 1);
    expect(sectionAnchor(SECTION_IDS.length - 1)).toBeLessThan(TOTAL);
  });

  it('shows no card in the middle of a flight', () => {
    for (const { id, from, to } of pairs) {
      const T = midFlight(from);
      expect(sectionOpacity(from, T) + sectionOpacity(to, T), id).toBeLessThan(0.2);
    }
  });
});
