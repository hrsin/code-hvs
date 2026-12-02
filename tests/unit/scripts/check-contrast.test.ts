import { describe, expect, it } from 'vitest';
import { checkContrast, contrastRatio, formatTable } from '../../../scripts/check-contrast.ts';
import { loadTokenSet } from '../../../scripts/tokens.load.ts';
import { resolveTokens } from '../../../scripts/tokens.schema.ts';

describe('contrastRatio', () => {
  it('matches known WCAG values', () => {
    expect(contrastRatio('#000000', '#FFFFFF')).toBeCloseTo(21, 5);
    expect(contrastRatio('#777777', '#FFFFFF')).toBeCloseTo(4.48, 2);
    expect(contrastRatio('#123456', '#123456')).toBe(1);
  });
});

describe('design token contrast (WCAG AA)', () => {
  const rows = checkContrast(resolveTokens(loadTokenSet()).color ?? {});

  it('every text/surface pair in use meets its minimum', () => {
    const failures = rows.filter((r) => !r.pass);
    if (failures.length) console.error(formatTable(failures));
    expect(failures).toEqual([]);
  });

  it('covers every surface for each foreground role', () => {
    expect(rows.length).toBeGreaterThanOrEqual(30);
  });
});
