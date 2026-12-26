import { describe, expect, it } from 'vitest';
import { knownPage, normalPath, publicPages } from '@core/content/publicPages';

describe('publicPages', () => {
  it('lists the site routes plus every given project page, sorted', () => {
    expect(publicPages(['zeta', 'alpha'])).toEqual([
      '/',
      '/about',
      '/contact',
      '/experience',
      '/privacy',
      '/projects',
      '/projects/alpha',
      '/projects/zeta',
      '/skills',
    ]);
  });

  it('lists only the routes with no projects', () => {
    expect(publicPages([])).toHaveLength(7);
  });
});

describe('knownPage', () => {
  const known = new Set(publicPages(['alpha']));

  it('accepts a real page, with or without a trailing slash', () => {
    expect(knownPage('/', known)).toBe('/');
    expect(knownPage('/about', known)).toBe('/about');
    expect(knownPage('/about/', known)).toBe('/about');
    expect(knownPage('/projects/alpha', known)).toBe('/projects/alpha');
  });

  it('refuses a page the site does not have', () => {
    for (const p of ['/tmp-analytics-preview', '/projects/beta', '/about//', '/wp-login.php', '']) {
      expect(knownPage(p, known), p).toBeNull();
    }
  });

  it('normalPath keeps the root and strips one trailing slash', () => {
    expect(normalPath('/')).toBe('/');
    expect(normalPath('/skills/')).toBe('/skills');
    expect(normalPath('/skills')).toBe('/skills');
  });
});
