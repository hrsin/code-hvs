import { describe, expect, it } from 'vitest';
import { isOwnerScope, labNav, LAB_NAV, signInLine } from '@core/lab/nav';

const current = (path: string) =>
  labNav(path)
    .flatMap((g) => g.items)
    .filter((i) => i.current)
    .map((i) => i.label);

describe('labNav', () => {
  it('groups Tools and Build with the agreed links', () => {
    expect(LAB_NAV.map((g) => g.group)).toEqual(['Tools', 'Build']);
    expect(labNav('/lab').flatMap((g) => g.items.map((i) => i.href))).toEqual([
      '/lab',
      '/lab/analytics',
      '/lab/profiles',
      '/lab/hours',
      '/lab/ui',
      '/lab/embed',
      '/lab/agents',
      '/lab/ml',
    ]);
  });
  it('marks exactly one current item for a page', () => {
    expect(current('/lab/analytics')).toEqual(['Analytics']);
    expect(current('/lab/analytics/')).toEqual(['Analytics']);
  });
  it('marks Overview only for /lab itself', () => {
    expect(current('/lab/')).toEqual(['Overview']);
    expect(current('/lab')).toEqual(['Overview']);
  });
  it('marks a page below a link, and none for unlisted pages', () => {
    expect(current('/lab/ui/buttons')).toEqual(['UI lab']);
    expect(current('/lab/projects/x')).toEqual([]);
    expect(current('/lab/uix')).toEqual([]);
  });
});

describe('isOwnerScope', () => {
  it('is true only for exactly /lab', () => {
    expect(isOwnerScope(['/lab'])).toBe(true);
    expect(isOwnerScope(['/lab/projects/x'])).toBe(false);
    expect(isOwnerScope(['/lab', '/lab/projects/x'])).toBe(false);
    expect(isOwnerScope([])).toBe(false);
  });
});

describe('signInLine', () => {
  it('says how the session signed in, or nothing', () => {
    expect(signInLine('password')).toBe('Signed in with password');
    expect(signInLine('google')).toBe('Signed in with Google');
    expect(signInLine(undefined)).toBeNull();
  });
});
