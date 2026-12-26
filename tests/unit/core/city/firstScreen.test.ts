// @vitest-environment node
import { beforeAll, describe, expect, it } from 'vitest';
import type { CityRoute } from '@core/city/routes';
import { cityContent } from '../../helpers/city';

let firstScreen: (route: CityRoute) => string;
beforeAll(async () => {
  (globalThis as { siteContent?: unknown }).siteContent = cityContent;
  ({ firstScreen } = await import('@ui/city/firstScreen'));
});
const words = (html: string) =>
  html
    .replace(/<!--.*?-->/g, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&#x27;/g, "'")
    .replace(/\s+/g, ' ');

describe('a page made on the server', () => {
  it('has the words the app shows first', () => {
    const { copy, projects } = cityContent;
    expect(words(firstScreen({ page: 'projects' }))).toContain(copy.projectsPage.title);
    expect(words(firstScreen({ page: 'contact' }))).toContain(copy.contactPage.text);
    expect(words(firstScreen({ page: 'about' }))).toContain('Back to the city');
    const { slug, tagline } = projects[0]!;
    expect(words(firstScreen({ page: 'project', slug }))).toContain(tagline);
  });
  it('is empty where the page begins elsewhere', () => {
    expect(firstScreen({ page: 'home' })).toBe('');
    expect(firstScreen({ page: 'about', section: 'skills' })).toBe('');
    expect(firstScreen({ page: 'project', slug: 'none-of-mine' })).toBe('');
  });
});
