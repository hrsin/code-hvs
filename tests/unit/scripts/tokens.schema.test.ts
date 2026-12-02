import { describe, expect, it } from 'vitest';
import { loadTokenSet } from '../../../scripts/tokens.load.ts';
import {
  parseTokenSet,
  resolveTokens,
  resolveValue,
  TOKEN_FILES,
} from '../../../scripts/tokens.schema.ts';

describe('design token files', () => {
  it('all validate against the schema and resolve', () => {
    const set = loadTokenSet();
    expect(Object.keys(set).sort()).toEqual([...TOKEN_FILES].sort());
    const t = resolveTokens(set);
    // Spot-check Brief §5 values survive the primitive → semantic indirection.
    expect(t.color?.bg).toBe('#07080B');
    expect(t.color?.primary).toBe('#22D3EE');
    expect(t.dur?.fast).toBe('150ms');
    expect(t.z?.cursor).toBe(1100);
    expect(t.space?.['24']).toBe('6rem');
    expect(t.glow?.primary).toBe('0 0 12px rgb(34 211 238 / 0.45)');
  });
});

describe('token schema', () => {
  const valid = () => {
    const set = loadTokenSet();
    return JSON.parse(JSON.stringify(set)) as Record<
      string,
      { semantic: Record<string, Record<string, unknown>> }
    >;
  };

  it('rejects an unresolved reference', () => {
    const raw = valid();
    raw.color!.semantic.color!.bg = '{color.neutral.999}';
    expect(() => parseTokenSet(raw)).toThrow(/Unresolved token reference/);
  });

  it('rejects a duplicate CSS variable across files', () => {
    const raw = valid();
    raw.z!.semantic.color = { bg: 1 };
    expect(() => parseTokenSet(raw)).toThrow(/--color-bg already defined/);
  });

  it('rejects a non-kebab key and unknown top-level fields', () => {
    const raw = valid();
    raw.radius!.semantic.radius!.Big = '1px';
    (raw.motion as Record<string, unknown>).extra = true;
    expect(() => parseTokenSet(raw)).toThrow(/semantic\.radius\.Big[\s\S]*motion\.json/);
  });

  it('passes literals through and flags malformed references', () => {
    const set = loadTokenSet();
    expect(resolveValue(set, 'rgb(0 0 0 / 0.5)')).toBe('rgb(0 0 0 / 0.5)');
    expect(() => resolveValue(set, '{color.cyan')).toThrow(/Malformed/);
  });
});
