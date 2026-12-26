import { describe, expect, it } from 'vitest';
import { tag, toCityContent } from '@core/content/cityContent';
import { markdownSections } from '@core/content/markdownSections';
import { citySchema } from '@core/content/cityTypes';
import { pagesSchema } from '@core/content/pageTypes';
import {
  achievementsSchema,
  educationSchema,
  profileSchema,
  socialsSchema,
} from '@core/content/types';
import cityJson from '@content/content.yaml?part=city';
import pagesJson from '@content/content.yaml?part=pages';
import profileJson from '@content/content.yaml?part=profile';
import socialsJson from '@content/content.yaml?part=socials';
import achievementsJson from '@content/content.yaml?part=achievements';
import educationJson from '@content/content.yaml?part=education';
import { loadExperience, loadProjects, loadSkills } from '../../helpers/content';

const loaded = loadProjects();
const input = {
  profile: profileSchema.parse(profileJson),
  socials: socialsSchema.parse(socialsJson).items,
  achievements: achievementsSchema.parse(achievementsJson).items,
  education: educationSchema.parse(educationJson).items,
  projects: loaded.map((p) => p.data),
  bodies: Object.fromEntries(loaded.map((p) => [p.data.slug, p.body])),
  experience: loadExperience(),
  skills: loadSkills(),
  city: citySchema.parse(cityJson),
  pages: pagesSchema.parse(pagesJson),
};
const content = toCityContent(input);

describe('markdownSections', () => {
  it('keeps the words of each section and drops owner questions', () => {
    const md = '## Problem\n\nToo slow.\n\nTODO(owner): why?\n\n## Results\n\n- A.\n- B.\n';
    expect(markdownSections(md)).toEqual([
      { title: 'Problem', body: 'Too slow.' },
      { title: 'Results', body: 'A. B.' },
    ]);
  });
  it('drops a section that holds only owner questions, also with Windows line ends', () => {
    expect(markdownSections('## Results\r\n\r\nTODO(owner): numbers?\r\n')).toEqual([]);
  });
});

describe('toCityContent', () => {
  it('lists the public projects in order, never the lab ones', () => {
    expect(content.projects.map((p) => p.slug)).toEqual([
      'six-layer-ecu',
      'driverless-perception',
      'lap-analysis-toolchain',
      'verse-job-tracker',
      'orion-website',
    ]);
  });

  it('names the fields each project can be found under', () => {
    expect(content.projects.map((p) => p.fields)).toEqual([
      ['Embedded'],
      ['Embedded'],
      ['Data'],
      ['Web', 'AI'],
      ['Web'],
    ]);
  });

  it("reads a card's figure from the project's first metric", () => {
    const [ecu, perception] = content.projects;
    expect(ecu!.stat).toEqual({ label: 'ECU processing', value: 20, decimals: 0, suffix: 'x' });
    expect(perception!.stat).toBeUndefined();
  });

  it('splits the write-up into the overview and the other sections', () => {
    const ecu = content.projects[0]!.detail;
    expect(ecu.overview).toMatch(/^Consolidated 5\+ 2-layer PCBs/);
    expect(ecu.sections.map((s) => s.title)).toEqual(['Problem', 'Results']);
  });

  it('has three roles, newest first, and three figures', () => {
    expect(content.experience.map((r) => r.anchor)).toEqual(['lead', 'daq', 'bms']);
    expect(content.experience[1]!.when).toBe('Apr 2024 — Jan 2025');
    expect(content.experience[0]!.when).toBe('Mar 2025 — Sep 2026');
    expect(content.stats.map((s) => s.value)).toEqual(['20x', '190+', '40%']);
  });

  it("tags each role with its skills, without the brackets' detail", () => {
    expect(tag('Python (Tkinter, data pipelines)')).toBe('Python');
    expect(tag('CAN Bus / DBC (Vector CANalyzer, CANdb++)')).toBe('CAN Bus / DBC');
    expect(tag('Arduino')).toBe('Arduino');
    for (const r of content.experience) expect(r.tags.length).toBeGreaterThan(0);
  });

  it('refuses a figure that is not in the role it cites', () => {
    const city = {
      ...input.city,
      stats: [{ from: 'lead', value: '99x', label: 'made up', short: 'Made up' }],
    };
    expect(() => toCityContent({ ...input, city })).toThrow(/99x/);
  });

  it('puts tools on the belt only, and every skill somewhere', () => {
    const panel = content.skills.flatMap((g) => g.items.map((i) => i.name));
    const all = input.skills.groups.flatMap((g) => g.items.map((i) => i.name));
    expect([...panel, ...content.toolbelt].sort()).toEqual([...all].sort());
    // the city's own signs leave none out
    expect(content.allSkills.flatMap((g) => g.items.map((i) => i.name))).toEqual(all);
  });

  it('keeps private details and unanswered questions out of the page', () => {
    const json = JSON.stringify(content);
    expect(json).not.toMatch(/TODO\(owner\)|lab-sample/);
  });

  it('links only to addresses the site has', () => {
    const slugs = content.projects.map((p) => `/projects/${p.slug}`);
    for (const r of content.copy.about.goodToKnow.readers)
      expect(['/resume.pdf', ...slugs]).toContain(r.link.href);
  });

  it('has a title for every page', () => {
    expect(content.titles['/']).toBe('Harshvardhan Singh · Software Engineer, Mumbai');
    expect(content.titles['/projects/six-layer-ecu']).toMatch(/^Custom 6-Layer/);
    expect(content.titles['/about']).toMatch(/^About: .+ · Harshvardhan Singh$/);
  });
});
