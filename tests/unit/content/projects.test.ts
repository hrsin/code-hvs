// Validates every project file against the schema and the phase 03 content rules.
import { describe, expect, it } from 'vitest';
import { loadProjects } from '../helpers/content';

const projects = loadProjects();
const RESUME_SLUGS = [
  'driverless-perception',
  'lap-analysis-toolchain',
  'orion-website',
  'six-layer-ecu',
  'verse-job-tracker',
];
const SECTIONS = ['Problem', 'Approach', 'Architecture', 'Results', 'What I learned'];

describe('project content', () => {
  it('every file validates and its slug matches its filename', () => {
    for (const p of projects) expect(p.file.endsWith(`/${p.data.slug}.md`), p.file).toBe(true);
  });

  it('the five resume projects are public, featured and linked to a scene prop', () => {
    const pub = projects.filter((p) => p.data.visibility === 'public');
    expect(pub.map((p) => p.data.slug).sort()).toEqual(RESUME_SLUGS);
    for (const p of pub) {
      expect(p.data.featured, p.data.slug).toBe(true);
      expect(p.data.sceneProp, p.data.slug).toBeDefined();
    }
  });

  it('public projects have all five body sections, in order', () => {
    for (const p of projects.filter((x) => x.data.visibility === 'public')) {
      const headings = [...p.body.matchAll(/^## (.+)$/gm)].map((m) => m[1]);
      expect(headings, p.data.slug).toEqual(SECTIONS);
    }
  });

  it('one lab sample exists for phase 09 and is not featured', () => {
    const lab = projects.filter((p) => p.data.visibility === 'lab');
    expect(lab.map((p) => p.data.slug)).toEqual(['lab-sample']);
    expect(lab[0]!.data.featured).toBe(false);
  });

  it('orders are unique', () => {
    const orders = projects.map((p) => p.data.order);
    expect(new Set(orders).size).toBe(orders.length);
  });
});
