import {
  createThemeTween,
  desertDune,
  lerpTheme,
  lerpValue,
  neonMegacity,
  resolveTheme,
} from '@core/scene/themes';
import { THEME_IDS } from '@core/scene/types';
import { tokens } from '@design/generated/tokens';
import { describe, expect, it } from 'vitest';

const HEX = /^#[0-9a-f]{6}$/i;

function collectHex(v: unknown, out: string[] = []): string[] {
  if (typeof v === 'string' && v.startsWith('#')) out.push(v);
  else if (v && typeof v === 'object') for (const x of Object.values(v)) collectHex(x, out);
  return out;
}

describe('themes', () => {
  it('every theme colour is a full #rrggbb hex (the tween can blend it)', () => {
    for (const t of [neonMegacity, desertDune]) {
      for (const c of collectHex(t)) expect(c, `${t.id}: ${c}`).toMatch(HEX);
    }
  });

  it('neon palette comes from the design tokens', () => {
    expect(neonMegacity.palette.primary).toBe(tokens.color.primary);
    expect(neonMegacity.palette.accent).toBe(tokens.color.accent);
    expect(neonMegacity.palette.amber).toBe(tokens.color.amber);
    expect(neonMegacity.neon).toContain(tokens.color.primary);
  });

  it('themes share one shape, so any pair can be blended', () => {
    const keys = (o: object): string[] =>
      Object.entries(o).flatMap(([k, v]) =>
        v && typeof v === 'object' && !Array.isArray(v) ? keys(v).map((s) => `${k}.${s}`) : [k],
      );
    expect(keys(desertDune).sort()).toEqual(keys(neonMegacity).sort());
    expect(THEME_IDS).toEqual(['neonMegacity', 'desertDune']);
  });

  it('resolveTheme gates non-default themes behind the switcher flag', () => {
    expect(resolveTheme('neonMegacity', false)).toBe(neonMegacity);
    expect(resolveTheme('desertDune', false)).toBeNull();
    expect(resolveTheme('desertDune', true)).toBe(desertDune);
    expect(resolveTheme(desertDune, false)).toBeNull();
    expect(resolveTheme('nope' as never, true)).toBeNull();
  });
});

describe('lerpValue / lerpTheme', () => {
  it('blends numbers, colours and tuples; switches ids half-way', () => {
    expect(lerpValue(0, 10, 0.25)).toBe(2.5);
    expect(lerpValue('#000000', '#ffffff', 0.5)).toBe('#808080');
    expect(lerpValue([0, 0, 0] as const, [2, 4, 6] as const, 0.5)).toEqual([1, 2, 3]);
    expect(lerpValue('a', 'b', 0.4)).toBe('a');
    expect(lerpValue('a', 'b', 0.6)).toBe('b');
  });

  it('end points are the themes themselves (by value)', () => {
    expect(lerpTheme(neonMegacity, desertDune, 0)).toEqual(neonMegacity);
    expect(lerpTheme(neonMegacity, desertDune, 1)).toEqual(desertDune);
    const mid = lerpTheme(neonMegacity, desertDune, 0.5);
    expect(mid.fog.density).toBeCloseTo((neonMegacity.fog.density + desertDune.fog.density) / 2);
  });
});

describe('createThemeTween', () => {
  it('blends over the duration, then reports idle', () => {
    const tw = createThemeTween(neonMegacity);
    expect(tw.update(0.016)).toBeNull();
    tw.to(desertDune, 1000);
    const mid = tw.update(0.5)!;
    expect(mid.singularity.scale).toBeGreaterThan(1);
    expect(mid.singularity.scale).toBeLessThan(1.8);
    expect(tw.update(0.6)).toBe(desertDune);
    expect(tw.update(0.016)).toBeNull();
    expect(tw.current()).toBe(desertDune);
  });

  it('0 ms switches on the next update; retargeting starts from the blended state', () => {
    const tw = createThemeTween(neonMegacity);
    tw.to(desertDune, 0);
    expect(tw.update(0)).toBe(desertDune);
    tw.to(neonMegacity, 1000);
    tw.update(0.5);
    const blended = tw.current();
    tw.to(desertDune, 1000);
    expect(tw.update(0)).toEqual(blended);
  });
});
