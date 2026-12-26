/**
 * Thin Astro adapter: loads the content file (src/content/content.yaml), returns plain data for
 * the pure selectors in `@core/content/selectors`. A framework port rewrites only this file
 * (plus `src/content.config.ts`).
 */
import { getCollection, getEntry, render } from 'astro:content';
import {
  achievementsSchema,
  educationSchema,
  experienceListSchema,
  flagsSchema,
  navSchema,
  profileSchema,
  skillsSchema,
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
import { pagesSchema, type PagesCopy } from '@core/content/pageTypes';
import cityJson from '@content/content.yaml?part=city';
import profileJson from '@content/content.yaml?part=profile';
import socialsJson from '@content/content.yaml?part=socials';
import achievementsJson from '@content/content.yaml?part=achievements';
import educationJson from '@content/content.yaml?part=education';
import navJson from '@content/content.yaml?part=nav';
import pagesJson from '@content/content.yaml?part=pages';
import experienceJson from '@content/content.yaml?part=experience';
import skillsJson from '@content/content.yaml?part=skills';
import flagsJson from '@content/content.yaml?part=flags';

export interface SiteData {
  profile: Profile;
  socials: Social[];
  achievements: Achievement[];
  education: Education[];
  nav: Nav;
  flags: Flags;
  city: CityData;
  pages: PagesCopy;
  experience: Experience[];
  skills: Skills;
}

export interface SiteContent extends SiteData {
  projects: Project[];
  /** Markdown body by project slug. */
  bodies: Record<string, string>;
}

/** Everything but the projects, validated with the core schemas (ADR-010, ADR-100). */
export const site: SiteData = {
  profile: profileSchema.parse(profileJson),
  socials: socialsSchema.parse(socialsJson).items,
  achievements: achievementsSchema.parse(achievementsJson).items,
  education: educationSchema.parse(educationJson).items,
  nav: navSchema.parse(navJson),
  flags: flagsSchema.parse(flagsJson) as Flags,
  city: citySchema.parse(cityJson),
  pages: pagesSchema.parse(pagesJson),
  experience: experienceListSchema.parse(experienceJson),
  skills: skillsSchema.parse(skillsJson),
};

let cache: Promise<SiteContent> | undefined;

/** All content as plain data, cached per build/process. */
export function loadContent(): Promise<SiteContent> {
  cache ??= (async () => {
    const projects = await getCollection('projects');
    return {
      ...site,
      projects: projects.map((e) => e.data),
      bodies: Object.fromEntries(projects.map((e) => [e.data.slug, e.body ?? ''])),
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
