// Validates the real site data files against the core schemas and pins resume facts.
import { describe, expect, it } from 'vitest';
import {
  achievementsSchema,
  educationSchema,
  FLAG_NAMES,
  flagsSchema,
  navSchema,
  profileSchema,
  socialsSchema,
} from '@core/content/types';
import profileJson from '@content/site/profile.json';
import socialsJson from '@content/site/socials.json';
import achievementsJson from '@content/site/achievements.json';
import educationJson from '@content/site/education.json';
import navJson from '@content/site/nav.json';
import flagsJson from '@content/site/flags.json';

describe('site data', () => {
  it('profile matches the resume and hides the phone', () => {
    const p = profileSchema.parse(profileJson);
    expect(p.name).toBe('Harshvardhan Singh');
    expect(p.location).toBe('Mumbai, India');
    expect(p.email).toBe('code.hvs@gmail.com');
    expect(p._verify).toBeUndefined(); // confirmed by the owner 2026-12-04
    expect(p.phone).toBe('[phone removed]');
    expect(p.showPhone).toBe(false);
    expect(p.domain).toBe('code-hvs.com');
  });

  it('socials: GitHub hrsin, LinkedIn harshvsingh2027, email from profile', () => {
    const s = socialsSchema.parse(socialsJson).items;
    expect(s.map((x) => x.id)).toEqual(['github', 'linkedin', 'email']);
    expect(s[0]).toMatchObject({ url: 'https://github.com/hrsin' });
    expect(s[1]).toMatchObject({ url: 'https://www.linkedin.com/in/harshvsingh2027' });
    expect(s[2]).not.toHaveProperty('url');
  });

  it('achievements, education and nav validate', () => {
    expect(achievementsSchema.parse(achievementsJson).items).toHaveLength(2);
    const [edu] = educationSchema.parse(educationJson).items;
    expect(edu).toMatchObject({ period: { start: '2023-08', end: '2027-08' } });
    expect(edu!.grade).toContain('8.98 / 10');
    const nav = navSchema.parse(navJson);
    expect(nav.items.map((i) => i.href)).toEqual([
      '/about',
      '/projects',
      '/experience',
      '/skills',
      '/contact',
    ]);
    expect(nav.items.at(-1)!.variant).toBe('primary');
  });

  it('flags: all §12 flags present, only labTeaser on', () => {
    const f = flagsSchema.parse(flagsJson);
    expect(Object.keys(f).sort()).toEqual([...FLAG_NAMES].sort());
    expect(
      Object.entries(f)
        .filter(([, v]) => v)
        .map(([k]) => k),
    ).toEqual(['labTeaser']);
  });
});
