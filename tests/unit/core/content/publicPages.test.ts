import { describe, expect, it } from 'vitest';
import { publicPages } from '@core/content/publicPages';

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
