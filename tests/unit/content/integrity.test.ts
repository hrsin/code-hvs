// Referential integrity across content: every cross-link resolves, and links agree both ways.
import { describe, expect, it } from 'vitest';
import { loadExperience, loadProjects, loadSkills } from '../helpers/content';

const projects = loadProjects().map((p) => p.data);
const roles = loadExperience();
const skills = loadSkills();
const items = skills.groups.flatMap((g) => g.items);

const publicSlugs = new Set(projects.filter((p) => p.visibility === 'public').map((p) => p.slug));
const anchors = new Set(roles.map((r) => r.anchor));

describe('referential integrity', () => {
  it('has the 5 skill groups from Brief §2', () => {
    expect(skills.groups.map((g) => g.id)).toEqual([
      'software',
      'embedded',
      'data-networking',
      'ai-ml',
      'web-design',
    ]);
  });

  it('project slugs and experience anchors never collide', () => {
    for (const p of projects) expect(anchors.has(p.slug), p.slug).toBe(false);
  });

  it('skill names are unique', () => {
    const names = items.map((i) => i.name);
    expect(new Set(names).size).toBe(names.length);
  });

  it('every usedIn ref resolves to a public project or an experience anchor', () => {
    for (const i of items)
      for (const ref of i.usedIn)
        expect(publicSlugs.has(ref) || anchors.has(ref), `${i.name} → ${ref}`).toBe(true);
  });

  it('every experience skill exists and lists that role in usedIn (and vice versa)', () => {
    const byName = new Map(items.map((i) => [i.name, i]));
    for (const r of roles) {
      for (const s of r.skills) {
        expect(byName.has(s), `${r.anchor} → ${s}`).toBe(true);
        expect(byName.get(s)!.usedIn, `${s} ↔ ${r.anchor}`).toContain(r.anchor);
      }
    }
    for (const i of items)
      for (const ref of i.usedIn.filter((x) => anchors.has(x))) {
        const role = roles.find((r) => r.anchor === ref)!;
        expect(role.skills, `${ref} ↔ ${i.name}`).toContain(i.name);
      }
  });

  it('headline ranks 1–3 are each used exactly once', () => {
    const ranks = [
      ...projects.filter((p) => p.visibility === 'public').flatMap((p) => p.metrics),
      ...roles.flatMap((r) => r.metrics),
    ]
      .map((m) => m.headline)
      .filter((h) => h !== undefined);
    // Rank 3 lives on an achievement (site data), checked in the selector tests.
    expect(ranks.sort()).toEqual([1, 2]);
  });
});
