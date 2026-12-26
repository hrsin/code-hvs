import { describe, expect, it } from 'vitest';
import { hiddenProjectSlugs } from '../../../scripts/seo';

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
