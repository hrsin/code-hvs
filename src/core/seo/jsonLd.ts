/**
 * Structured data (Brief §15): a schema.org `Person` for the owner, whose `ProfilePage` is About, the
 * `WebSite`, and a `CreativeWork` per project, built from content only (no invented facts). `jsonLdScript` serialises for a
 * `<script type="application/ld+json">` without letting content close the tag.
 */
import type { Achievement, Education, Profile, Project, Skills, Social } from '../content/types';
import { shortRole } from './meta';

export type JsonLd = Record<string, unknown> & { '@context'?: string; '@type': string };

const CONTEXT = 'https://schema.org';
const personId = (site: string | URL) => new URL('/#person', site).href;

/** What the content says about the owner beyond the profile. */
export interface PersonDetail {
  achievements: readonly Achievement[];
  education: readonly Education[];
  skills: Pick<Skills, 'groups'>;
}

/** schema.org asks for the two-letter code; a country not listed here goes in by name. */
const COUNTRY_CODES: Readonly<Record<string, string>> = { India: 'IN' };

/** "Mumbai, India": the city, and the country when there is one. */
function address(location: string) {
  const [city, country] = location.split(',').map((s) => s.trim());
  return {
    '@type': 'PostalAddress',
    addressLocality: city,
    ...(country ? { addressCountry: COUNTRY_CODES[country] ?? country } : {}),
  };
}

/** `sameAs` lists the owner's profiles elsewhere (link socials only; the email is a property). */
export function personJsonLd(
  profile: Pick<Profile, 'name' | 'brand' | 'title' | 'email' | 'location' | 'tagline'>,
  socials: readonly Social[],
  site: string | URL,
  { achievements, education, skills }: PersonDetail,
): JsonLd {
  const sameAs = socials.flatMap((s) => (s.type === 'link' ? [s.url] : []));
  return {
    '@context': CONTEXT,
    '@type': 'Person',
    '@id': personId(site),
    name: profile.name,
    alternateName: profile.brand,
    jobTitle: shortRole(profile.title),
    description: profile.tagline,
    email: `mailto:${profile.email}`,
    url: new URL('/', site).href,
    ...(profile.location ? { address: address(profile.location) } : {}),
    // not `alumniOf`: that is for a school one has left
    affiliation: education.map((e) => ({ '@type': 'CollegeOrUniversity', name: e.institution })),
    award: achievements
      .filter((a) => a.award)
      .map((a) => [a.title, a.event].filter(Boolean).join(', ')),
    // without what is in brackets: "Python (Tkinter, data pipelines)"
    knowsAbout: skills.groups.flatMap((g) => g.items.map((i) => i.name.replace(/\s*\(.*\)$/, ''))),
    sameAs,
  };
}

/** About, as the page about `person`. */
export function profilePageJsonLd(person: JsonLd, site: string | URL): JsonLd {
  const url = new URL('/about', site).href;
  // the tagline is on the home page, not on this one, and search data may only say what its page shows
  const { '@context': _, description: __, ...mainEntity } = person;
  return { '@context': CONTEXT, '@type': 'ProfilePage', '@id': `${url}#profile`, url, mainEntity };
}

/** Names the site in search results, in place of its address. */
export function webSiteJsonLd(
  profile: Pick<Profile, 'name' | 'brand'>,
  site: string | URL,
): JsonLd {
  return {
    '@context': CONTEXT,
    '@type': 'WebSite',
    '@id': new URL('/#website', site).href,
    name: profile.name,
    alternateName: profile.brand,
    url: new URL('/', site).href,
    inLanguage: 'en',
    publisher: { '@id': personId(site) },
  };
}

/** Period → ISO dates (`2024-03`); an ongoing project has no end date. */
function dates(period: Project['period']) {
  if (!period) return {};
  return {
    dateCreated: period.start,
    ...(period.end && period.end !== 'present' ? { dateModified: period.end } : {}),
  };
}

export function creativeWorkJsonLd(
  project: Pick<Project, 'title' | 'slug' | 'summary' | 'stack' | 'category' | 'period' | 'links'>,
  author: Pick<Profile, 'name'>,
  site: string | URL,
  image?: string,
): JsonLd {
  const url = new URL(`/projects/${project.slug}`, site).href;
  const codeRepository = project.links.github;
  return {
    '@context': CONTEXT,
    '@type': 'CreativeWork',
    '@id': `${url}#work`,
    name: project.title,
    headline: project.title,
    description: project.summary,
    url,
    author: { '@type': 'Person', '@id': personId(site), name: author.name },
    keywords: [...project.category, ...project.stack].join(', '),
    ...(image ? { image: new URL(image, site).href } : {}),
    ...dates(project.period),
    ...(codeRepository ? { isBasedOn: codeRepository } : {}),
  };
}

/** JSON for an inline script: `<` is escaped so no string can end the element early. */
export function jsonLdScript(data: JsonLd | readonly JsonLd[]): string {
  return JSON.stringify(data).replace(/</g, '\\u003c');
}
