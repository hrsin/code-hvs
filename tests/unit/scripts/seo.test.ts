import { describe, expect, it } from 'vitest';
import { hiddenProjectSlugs, updatedDays } from '../../../scripts/seo';

describe('hiddenProjectSlugs', () => {
  it('lists unlisted and lab projects', () => {
    const p = (slug: string, visibility?: string) => ({
      slug,
      body: '',
      ...(visibility && { visibility }),
    });
    const projects = [p('a', 'public'), p('b', 'unlisted'), p('c', 'lab'), p('d')];
    expect([...hiddenProjectSlugs(projects)]).toEqual(['b', 'c']);
  });

  it('finds the lab sample in the real content', () => {
    expect(hiddenProjectSlugs().has('lab-sample')).toBe(true);
  });
});

describe('updatedDays', () => {
  it('gives each page its own day, and none to a page without one', () => {
    const days = updatedDays({
      pages: {
        search: { home: { updated: '2026-01-02' }, about: { updated: '2026-01-03' }, contact: {} },
      },
      projects: [
        { slug: 'a', body: '', updated: '2026-01-04' },
        { slug: 'b', body: '' },
      ],
    });
    expect([...days]).toEqual([
      ['/', '2026-01-02'],
      ['/about', '2026-01-03'],
      ['/projects/a', '2026-01-04'],
    ]);
  });
});
