import { describe, expect, it } from 'vitest';
import { allSeoPages, projectSeoPage, staticSeoPages, STATIC_PAGES } from '@core/seo/pages';
import { formatTitle, homeTitle } from '@core/seo/meta';
import { profileSchema } from '@core/content/types';
import { pagesSchema } from '@core/content/pageTypes';
import pagesJson from '@content/content.yaml?part=pages';
import profileJson from '@content/content.yaml?part=profile';
import { loadExperience, loadProjects } from '../../helpers/content';

const content = {
  profile: profileSchema.parse(profileJson),
  projects: loadProjects().map((p) => p.data),
  experience: loadExperience(),
  pages: pagesSchema.parse(pagesJson),
};

describe('SEO pages', () => {
  const pages = allSeoPages(content);

  it('cover every static page and every project with a detail page (no lab)', () => {
    const keys = pages.map((p) => p.key);
    expect(keys.slice(0, STATIC_PAGES.length)).toEqual([...STATIC_PAGES]);
    expect(keys).toContain('project/six-layer-ecu');
    expect(keys.some((k) => k.includes('lab-sample'))).toBe(false);
  });

  it('give each page a unique title, description and image', () => {
    for (const field of ['title', 'description', 'image', 'path'] as const) {
      const values = pages.map((p) => p[field]);
      expect(new Set(values).size, field).toBe(values.length);
    }
    expect(pages.every((p) => p.description.length >= 20)).toBe(true);
  });

  // about what a search result has room for; longer is cut off mid-sentence
  it.each(pages.map((p) => [p.path, p] as const))('%s fits a search result', (path, p) => {
    const title = formatTitle(p.title, homeTitle(content.profile));
    expect(title.length, title).toBeLessThanOrEqual(65);
    expect(p.description.length, p.description).toBeLessThanOrEqual(165);
    if (path !== '/contact') expect(p.title ?? title).not.toMatch(/^\w+$/); // says more than "Skills"
  });

  it('use content for their copy', () => {
    const s = staticSeoPages(content);
    expect(s.home.title).toBeUndefined();
    expect(s.home.description).toMatch(/^Harshvardhan Singh is a software engineer in Mumbai/);
    expect(s.home.card).toEqual({ eyebrow: '// Software Engineer', title: 'Harshvardhan Singh' });
    expect(s.experience.description).toContain('Orion Racing India');
    expect(s.about.description).toContain('Harshvardhan Singh');
    expect(pages.some((p) => /[{}]/.test(`${p.title} ${p.description}`))).toBe(false);
    const ecu = content.projects.find((p) => p.slug === 'six-layer-ecu')!;
    expect(projectSeoPage(ecu)).toMatchObject({
      title: ecu.title,
      description: ecu.summary,
      image: '/og/project/six-layer-ecu.png',
      card: { eyebrow: '// project', tags: ecu.stack.slice(0, 4) },
    });
  });
});
