import { describe, expect, it } from 'vitest';
import {
  canonicalUrl,
  formatTitle,
  homeTitle,
  ogImagePath,
  projectOgKey,
  sitemapAllows,
} from '@core/seo/meta';

describe('titles', () => {
  it('runs page titles through the template; the home page has its own', () => {
    expect(formatTitle('Projects', 'Home')).toBe('Projects · Harshvardhan Singh');
    expect(formatTitle('  ', 'Home')).toBe('Home');
    expect(formatTitle(undefined, 'Home')).toBe('Home');
  });

  it('builds the home title from the name and the first part of the job title', () => {
    expect(
      homeTitle({ name: 'Harshvardhan Singh', title: 'Software Engineer — Systems, Data' }),
    ).toBe('Harshvardhan Singh · Software Engineer');
    expect(homeTitle({ name: 'A', title: 'Engineer' })).toBe('A · Engineer');
    expect(homeTitle({ name: 'A', title: 'Engineer — B', location: 'Pune, India' })).toBe(
      'A · Engineer, Pune',
    );
  });
});

describe('canonicalUrl', () => {
  it('is absolute, without trailing slash, query or hash', () => {
    const site = 'https://code-hvs.com';
    expect(canonicalUrl('/', site)).toBe('https://code-hvs.com/');
    expect(canonicalUrl('/contact/', site)).toBe('https://code-hvs.com/contact');
    expect(canonicalUrl('/projects/x?c=web#a', site)).toBe('https://code-hvs.com/projects/x');
    expect(canonicalUrl('https://code-hvs.com/skills/', site)).toBe('https://code-hvs.com/skills');
  });
});

describe('og paths', () => {
  it('keys map to PNGs under /og', () => {
    expect(ogImagePath('home')).toBe('/og/home.png');
    expect(ogImagePath(projectOgKey('ecu'))).toBe('/og/project/ecu.png');
  });
});

describe('sitemapAllows', () => {
  const hidden = new Set(['unlisted-one', 'lab-sample']);
  it.each([
    ['https://code-hvs.com/', true],
    ['https://code-hvs.com/projects/', true],
    ['https://code-hvs.com/projects/six-layer-ecu/', true],
    ['https://code-hvs.com/projects/unlisted-one/', false],
    ['https://code-hvs.com/projects/lab-sample', false],
    ['https://code-hvs.com/lab/', false],
    ['https://code-hvs.com/lab/ui/', false],
    ['https://code-hvs.com/laboratory/', true],
    ['https://code-hvs.com/404/', false],
    ['https://code-hvs.com/api/contact', false],
    ['https://code-hvs.com/og/home.png', false],
    ['https://code-hvs.com/privacy/', false],
  ])('%s → %s', (url, allowed) => {
    expect(sitemapAllows(url, hidden)).toBe(allowed);
  });
});
