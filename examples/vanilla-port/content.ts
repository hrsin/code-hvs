/** Builds the page's content block from the same files as the site, without Astro. */
import { parse } from 'yaml';
import { CITY_CONTENT_ID } from '@core/city/contentTypes';
import { toCityContent } from '@core/content/cityContent';
import { citySchema } from '@core/content/cityTypes';
import {
  achievementsSchema,
  educationSchema,
  experienceSchema,
  profileSchema,
  projectSchema,
  skillsSchema,
  socialsSchema,
} from '@core/content/types';
import achievements from '../../src/content/site/achievements.json';
import city from '../../src/content/site/city.json';
import education from '../../src/content/site/education.json';
import profile from '../../src/content/site/profile.json';
import socials from '../../src/content/site/socials.json';

const files = import.meta.glob(
  ['../../src/content/projects/*.md', '!../../src/content/projects/README.md'],
  { eager: true, query: '?raw', import: 'default' },
) as Record<string, string>;
const roles = import.meta.glob('../../src/content/experience/*.json', {
  eager: true,
  import: 'default',
});
const skills = import.meta.glob('../../src/content/skills/*.json', {
  eager: true,
  import: 'default',
});

const projects = Object.values(files).map((raw) => {
  const [, front = '', body = ''] = /^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/.exec(raw) ?? [];
  return { data: projectSchema.parse(parse(front)), body };
});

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
      projects: projects.map((p) => p.data),
      bodies: Object.fromEntries(projects.map((p) => [p.data.slug, p.body])),
      experience: Object.values(roles).map((r) => experienceSchema.parse(r)),
      skills: skillsSchema.parse(Object.values(skills)[0]),
      city: citySchema.parse(city),
    }),
  );
  document.body.append(block);
}
