/**
 * Thin Astro adapter: loads the content collections and site JSON, returns plain data for
 * the pure selectors in `@core/content/selectors`. A framework port rewrites only this file
 * (plus `src/content.config.ts`).
 */
import { getCollection, getEntry, render } from 'astro:content';
import {
  achievementsSchema,
  educationSchema,
  flagsSchema,
  navSchema,
  profileSchema,
  socialsSchema,
} from '@core/content/types';
import type {
  Achievement,
  Education,
  Experience,
  Flags,
  Nav,
  Profile,
  Project,
  Skills,
  Social,
} from '@core/content/types';
import { citySchema, type CityData } from '@core/content/cityTypes';
import cityJson from '@content/site/city.json';
import profileJson from '@content/site/profile.json';
import socialsJson from '@content/site/socials.json';
import achievementsJson from '@content/site/achievements.json';
import educationJson from '@content/site/education.json';
import navJson from '@content/site/nav.json';
import flagsJson from '@content/site/flags.json';

export interface SiteData {
  profile: Profile;
  socials: Social[];
  achievements: Achievement[];
  education: Education[];
  nav: Nav;
  flags: Flags;
  city: CityData;
}

export interface SiteContent extends SiteData {
  projects: Project[];
  /** Markdown body by project slug. */
  bodies: Record<string, string>;
  experience: Experience[];
  skills: Skills;
}

/** Site JSON, validated with the same core schemas as the collections (ADR-010). */
export const site: SiteData = {
  profile: profileSchema.parse(profileJson),
  socials: socialsSchema.parse(socialsJson).items,
  achievements: achievementsSchema.parse(achievementsJson).items,
  education: educationSchema.parse(educationJson).items,
  nav: navSchema.parse(navJson),
  flags: flagsSchema.parse(flagsJson) as Flags,
  city: citySchema.parse(cityJson),
};

let cache: Promise<SiteContent> | undefined;

/** All content as plain data, cached per build/process. */
export function loadContent(): Promise<SiteContent> {
  cache ??= (async () => {
    const [projects, experience, skills] = await Promise.all([
      getCollection('projects'),
      getCollection('experience'),
      getCollection('skills'),
    ]);
    const skillsData = skills[0]?.data;
    if (!skillsData) throw new Error('src/content/skills/skills.json is missing');
    return {
      ...site,
      projects: projects.map((e) => e.data),
      bodies: Object.fromEntries(projects.map((e) => [e.data.slug, e.body ?? ''])),
      experience: experience.map((e) => e.data),
      skills: skillsData,
    };
  })();
  return cache;
}

/** A project's data plus its rendered Markdown body (for `/projects/[slug]`). */
export async function renderProject(slug: string) {
  const entry = await getEntry('projects', slug);
  if (!entry) return undefined;
  return { data: entry.data, ...(await render(entry)) };
}
