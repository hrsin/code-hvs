// What the site's own content file gives the city.
import { toCityContent } from '@core/content/cityContent';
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
import { loadExperience, loadProjects, loadSkills } from './content';

const loaded = loadProjects();
export const cityInput = {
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
export const cityContent = toCityContent(cityInput);
