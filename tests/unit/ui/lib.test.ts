import { describe, expect, it, vi } from 'vitest';
import { behaviorAttrs } from '@ui/lib/behaviorAttrs';
import { componentTokenStyle, mergeStyle, tokenRef } from '@ui/lib/tokenStyle';

describe('behaviorAttrs', () => {
  it('merges defaults with instance behaviors and serialises opts', () => {
    expect(
      behaviorAttrs(['magnetic', 'glitch'], { magnetic: { strength: 0.5 } }, ['ripple']),
    ).toEqual({
      'data-behavior': 'ripple magnetic glitch',
      'data-behavior-opts': '{"magnetic":{"strength":0.5}}',
    });
  });

  it('removes a default with a "-" prefix and accepts a string list', () => {
    expect(behaviorAttrs('-ripple tilt', undefined, ['ripple'])).toEqual({
      'data-behavior': 'tilt',
    });
  });

  it('emits nothing when there is nothing to attach', () => {
    expect(behaviorAttrs()).toEqual({});
    expect(behaviorAttrs([], {})).toEqual({});
  });
});

describe('tokenStyle', () => {
  it('resolves token names by group hint, group-key form or colour fallback', () => {
    expect(tokenRef('accent', 'color')).toBe('var(--color-accent)');
    expect(tokenRef('lg', 'radius')).toBe('var(--radius-lg)');
    expect(tokenRef('glow-accent')).toBe('var(--glow-accent)');
    expect(tokenRef('surface-2')).toBe('var(--color-surface-2)');
    expect(tokenRef('var(--x)')).toBe('var(--x)');
    expect(tokenRef('0')).toBe('0');
  });

  it('warns (dev) on unknown names and passes them through', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect(tokenRef('nope')).toBe('nope');
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });

  it('builds component custom properties', () => {
    expect(
      componentTokenStyle(
        'btn',
        { bg: 'accent', radius: 'pill', fg: undefined },
        { bg: 'color', radius: 'radius' },
      ),
    ).toBe('--btn-bg: var(--color-accent); --btn-radius: var(--radius-pill)');
  });

  it('merges style strings and objects', () => {
    expect(mergeStyle('a: 1;', { b: '2', c: undefined }, undefined, '')).toBe('a: 1; b: 2');
    expect(mergeStyle()).toBeUndefined();
  });
});
