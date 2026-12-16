import { describe, expect, it } from 'vitest';
import {
  experienceSchema,
  flagsSchema,
  periodSchema,
  profileSchema,
  projectSchema,
  skillsSchema,
  socialsSchema,
} from '@core/content/types';

const validProject = {
  title: 'Sample',
  slug: 'sample-project',
  summary: 'One line.',
  category: ['embedded'],
  order: 1,
};

describe('projectSchema', () => {
  it('accepts a minimal valid project and fills defaults', () => {
    const p = projectSchema.parse(validProject);
    expect(p).toMatchObject({
      visibility: 'public',
      featured: false,
      stack: [],
      metrics: [],
      links: {},
    });
  });

  it('rejects an invalid project with a useful path', () => {
    const r = projectSchema.safeParse({
      ...validProject,
      slug: 'Not Kebab',
      category: ['quantum'],
      visibility: 'secret',
      card: { accent: 'red' },
    });
    expect(r.success).toBe(false);
    const paths = r.error!.issues.map((i) => i.path.join('.'));
    expect(paths).toEqual(
      expect.arrayContaining(['slug', 'category.0', 'visibility', 'card.accent']),
    );
  });
});

describe('periodSchema', () => {
  it('accepts YYYY-MM ranges and "present"', () => {
    expect(periodSchema.safeParse({ start: '2025-03', end: '2026-09' }).success).toBe(true);
    expect(periodSchema.safeParse({ start: '2025-03', end: 'present' }).success).toBe(true);
  });
  it('rejects bad months and an end before the start', () => {
    expect(periodSchema.safeParse({ start: '2025-13' }).success).toBe(false);
    expect(periodSchema.safeParse({ start: '2025-03', end: '2024-01' }).success).toBe(false);
  });
});

describe('experienceSchema', () => {
  const valid = {
    org: 'Org',
    role: 'Role',
    anchor: 'lead',
    period: { start: '2025-03', end: '2026-09' },
    bullets: ['Did a thing.'],
    highlights: ['Key result'],
  };
  it('accepts a valid role', () => {
    expect(experienceSchema.parse(valid).skills).toEqual([]);
  });
  it('rejects a role with no bullets', () => {
    expect(experienceSchema.safeParse({ ...valid, bullets: [] }).success).toBe(false);
  });
});

describe('skillsSchema', () => {
  it('accepts groups and rejects a non-kebab usedIn ref', () => {
    const good = { groups: [{ id: 'software', label: 'Software', items: [{ name: 'Rust' }] }] };
    expect(skillsSchema.parse(good).groups[0]!.items[0]!.usedIn).toEqual([]);
    const bad = structuredClone(good) as { groups: { items: { usedIn?: string[] }[] }[] };
    bad.groups[0]!.items[0]!.usedIn = ['Six Layer ECU'];
    expect(skillsSchema.safeParse(bad).success).toBe(false);
  });
});

describe('site schemas', () => {
  it('profile requires a valid email and defaults showPhone to false', () => {
    const base = {
      name: 'N',
      title: 'T',
      tagline: 'Tag',
      summary: 'S',
      location: 'L',
      email: 'a@b.co',
      domain: 'example.com',
      resume: '/resume.pdf',
    };
    expect(profileSchema.parse(base).showPhone).toBe(false);
    expect(profileSchema.safeParse({ ...base, email: 'nope' }).success).toBe(false);
  });

  it('socials: email entries carry no url; links need one', () => {
    expect(
      socialsSchema.safeParse({
        items: [{ type: 'email', id: 'email', label: 'Email', icon: 'mail' }],
      }).success,
    ).toBe(true);
    expect(
      socialsSchema.safeParse({
        items: [{ type: 'link', id: 'gh', label: 'GitHub', icon: 'github', handle: 'x' }],
      }).success,
    ).toBe(false);
  });

  it('flags: every known flag is required and unknown flags are rejected', () => {
    const all = {
      aiChat: false,
      sceneThemeSwitcher: false,
      soundFx: false,
      labTeaser: true,
      webgpu: false,
      gyro: false,
    };
    expect(flagsSchema.safeParse(all).success).toBe(true);
    expect(flagsSchema.safeParse({ ...all, typo: true }).success).toBe(false);
    expect(flagsSchema.safeParse({ aiChat: true }).success).toBe(false);
  });
});
