import { billboardDetail, toSceneData } from '@core/scene/sceneData';
import { describe, expect, it } from 'vitest';
import { loadProjects } from '../../helpers/content';

const projects = loadProjects().map((p) => p.data);

describe('toSceneData (billboards from real content)', () => {
  const { billboards } = toSceneData(projects);

  it('shows 3–5 featured public projects, billboard props first', () => {
    expect(billboards.length).toBeGreaterThanOrEqual(3);
    expect(billboards.length).toBeLessThanOrEqual(5);
    const bySlug = new Map(projects.map((p) => [p.slug, p]));
    for (const b of billboards) {
      const p = bySlug.get(b.slug)!;
      expect(p.featured && p.visibility === 'public').toBe(true);
      expect(b.route).toBe(`/projects/${p.slug}`);
      expect(b.title).toBe(p.title);
    }
    const props = billboards.map((b) => bySlug.get(b.slug)!.sceneProp);
    const firstOther = props.findIndex((s) => s !== 'billboard');
    if (firstOther >= 0) expect(props.slice(firstOther)).not.toContain('billboard');
  });

  it('detail lines come from metrics or stack only (never invented)', () => {
    for (const b of billboards) {
      const p = projects.find((x) => x.slug === b.slug)!;
      const allowed = [
        ...p.metrics.map((m) => `${m.value} ${m.label}`),
        p.stack.slice(0, 3).join(' · '),
      ];
      expect(allowed).toContain(b.detail);
      expect(billboardDetail(p)).toBe(b.detail);
    }
  });

  it('never includes lab or unlisted projects', () => {
    const slugs = billboards.map((b) => b.slug);
    expect(slugs).not.toContain('lab-sample');
  });
});
