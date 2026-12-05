/**
 * Structured data (Brief §15): a schema.org `Person` for the owner and a `CreativeWork` per
 * project, built from content only (no invented facts). `jsonLdScript` serialises for a
 * `<script type="application/ld+json">` without letting content close the tag.
 */
import type { Profile, Project, Social } from '../content/types';

export type JsonLd = Record<string, unknown> & { '@context'?: string; '@type': string };

const CONTEXT = 'https://schema.org';
const personId = (site: string | URL) => new URL('/#person', site).href;

/** `sameAs` lists the owner's profiles elsewhere (link socials only; the email is a property). */
export function personJsonLd(
  profile: Pick<Profile, 'name' | 'title' | 'email' | 'location' | 'tagline'>,
  socials: readonly Social[],
  site: string | URL,
): JsonLd {
  const sameAs = socials.flatMap((s) => (s.type === 'link' ? [s.url] : []));
  return {
    '@context': CONTEXT,
    '@type': 'Person',
    '@id': personId(site),
    name: profile.name,
    jobTitle: profile.title,
    description: profile.tagline,
    email: `mailto:${profile.email}`,
    url: new URL('/', site).href,
    ...(profile.location
      ? { address: { '@type': 'PostalAddress', addressLocality: profile.location } }
      : {}),
    sameAs,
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
