import { sceneContent, type LiveContent } from '@core/city/halcyon/port/content';
import { describe, expect, it } from 'vitest';

const project = {
  slug: 'one',
  name: 'One',
  kind: 'Web',
  accent: '#ffffff',
  tagline: 'It does a thing.',
  tags: ['A'],
  detail: {
    highlights: [
      { value: '3x', label: 'faster' },
      { value: '2', label: 'boards' },
      { value: '9', label: 'more' },
    ],
  },
};
const site: LiveContent = {
  identity: { name: 'Some One' },
  experience: [
    { title: 'Lead', when: 'Apr 2024 — Sep 2026', org: 'Team', text: 'Did this. Did that.' },
  ],
  projects: [project],
  skills: [{ title: 'Software', items: [{ name: 'Python (data pipelines)' }] }],
};

describe('sceneContent', () => {
  it("puts the site's words on the city's signs as they are", () => {
    const c = sceneContent(site);
    expect(c.name).toBe('Some One');
    expect(c.experience[0]).toEqual({
      title: 'Lead',
      period: 'Apr 2024 – Sep 2026',
      points: ['Did this.', 'Did that.'],
    });
    expect(c.projects[0]).toMatchObject({ id: 'one', colour: '#ffffff', text: 'It does a thing.' });
    expect(c.projects[0]!.results).toEqual(['3x faster', '2 boards']); // a panel has room for two
  });

  it('hangs up the skills without their brackets, and the tool belt with the rest', () => {
    expect(sceneContent(site).skills).toEqual([{ name: 'Software', items: ['Python'] }]);
    const all = [{ title: 'Tools', items: [{ name: 'Git' }] }];
    expect(sceneContent({ ...site, allSkills: all }).skills[0]!.items).toEqual(['Git']);
  });
});
