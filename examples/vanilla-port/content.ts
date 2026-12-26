/** Builds the page's content block from the same files as the site, without Astro. */
import { CITY_CONTENT_ID } from '@core/city/contentTypes';
import { toCityContent } from '@core/content/cityContent';
import { citySchema } from '@core/content/cityTypes';
import { pagesSchema } from '@core/content/pageTypes';
import {
  achievementsSchema,
  educationSchema,
  experienceListSchema,
  profileSchema,
  projectFileSchema,
  skillsSchema,
  socialsSchema,
} from '@core/content/types';
import achievements from '@content/content.yaml?part=achievements';
import city from '@content/content.yaml?part=city';
import education from '@content/content.yaml?part=education';
import experience from '@content/content.yaml?part=experience';
import pages from '@content/content.yaml?part=pages';
import profile from '@content/content.yaml?part=profile';
import projects from '@content/content.yaml?part=projects';
import skills from '@content/content.yaml?part=skills';
import socials from '@content/content.yaml?part=socials';

const listed = projectFileSchema.parse(projects);

export function addCityContent(): void {
  const block = document.createElement('script');
  block.type = 'application/json';
  block.id = CITY_CONTENT_ID;
  block.textContent = JSON.stringify(
    toCityContent({
      profile: profileSchema.parse(profile),
      socials: socialsSchema.parse(socials).items,
      achievements: achievementsSchema.parse(achievements).items,
      education: educationSchema.parse(education).items,
      projects: listed,
      bodies: Object.fromEntries(listed.map((p) => [p.slug, p.body])),
      experience: experienceListSchema.parse(experience),
      skills: skillsSchema.parse(skills),
      city: citySchema.parse(city),
      pages: pagesSchema.parse(pages),
    }),
  );
  document.body.append(block);
}
