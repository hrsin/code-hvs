// JSON-LD schema check (phase 08 T7): the Person and every real project's CreativeWork satisfy
// the schema.org properties we rely on, with absolute URLs and no invented fields.
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { creativeWorkJsonLd, jsonLdScript, personJsonLd } from '@core/seo/jsonLd';
import { getDetailProjects, isIndexable } from '@core/content/selectors';
import { profileSchema, projectSchema, socialsSchema } from '@core/content/types';
import profileJson from '@content/content.yaml?part=profile';
import socialsJson from '@content/content.yaml?part=socials';
import { loadProjects } from '../../helpers/content';

const SITE = 'https://code-hvs.com';
const profile = profileSchema.parse(profileJson);
const socials = socialsSchema.parse(socialsJson).items;
const absolute = z.url().startsWith(`${SITE}/`);
const isoMonth = z.string().regex(/^\d{4}-\d{2}(-\d{2})?$/);

const personShape = z
  .object({
    '@context': z.literal('https://schema.org'),
    '@type': z.literal('Person'),
    '@id': absolute,
    name: z.string().min(1),
    jobTitle: z.string().min(1),
    description: z.string().min(1),
    email: z.string().startsWith('mailto:'),
    url: absolute,
    address: z.object({ '@type': z.literal('PostalAddress'), addressLocality: z.string() }),
    sameAs: z.array(z.url()).min(1),
  })
  .strict();

const workShape = z
  .object({
    '@context': z.literal('https://schema.org'),
    '@type': z.literal('CreativeWork'),
    '@id': absolute,
    name: z.string().min(1),
    headline: z.string().min(1).max(110),
    description: z.string().min(1),
    url: absolute,
    author: z.object({ '@type': z.literal('Person'), '@id': absolute, name: z.string() }),
    keywords: z.string().min(1),
    image: absolute.optional(),
    dateCreated: isoMonth.optional(),
    dateModified: isoMonth.optional(),
    isBasedOn: z.url().optional(),
  })
  .strict();

describe('personJsonLd', () => {
  const person = personJsonLd(profile, socials, SITE);

  it('satisfies the Person shape', () => {
    expect(personShape.safeParse(person).error).toBeUndefined();
  });

  it('links GitHub and LinkedIn in sameAs, never the email', () => {
    expect(person.sameAs).toEqual([
      'https://github.com/hrsin',
      'https://www.linkedin.com/in/harshvsingh2027',
    ]);
    expect(person.name).toBe('Harshvardhan Singh');
  });
});

describe('creativeWorkJsonLd', () => {
  const projects = getDetailProjects(loadProjects().map((p) => p.data)).filter(isIndexable);

  it.each(projects.map((p) => [p.slug, p] as const))('%s satisfies the shape', (slug, p) => {
    const work = creativeWorkJsonLd(p, profile, SITE, `/og/project/${slug}.png`);
    expect(workShape.safeParse(work).error).toBeUndefined();
    expect(work.url).toBe(`${SITE}/projects/${slug}`);
    expect(work.image).toBe(`${SITE}/og/project/${slug}.png`);
    expect((work.author as { '@id': string })['@id']).toBe(`${SITE}/#person`);
  });

  it('maps the period and repository when present', () => {
    const p = projectSchema.parse({
      title: 'T',
      slug: 't',
      summary: 's',
      category: ['web'],
      stack: ['Astro'],
      order: 1,
      period: { start: '2024-03', end: '2024-09' },
      links: { github: 'https://github.com/x/y' },
    });
    const work = creativeWorkJsonLd(p, profile, SITE);
    expect(work).toMatchObject({
      dateCreated: '2024-03',
      dateModified: '2024-09',
      isBasedOn: 'https://github.com/x/y',
      keywords: 'web, Astro',
    });
    expect(work).not.toHaveProperty('image');
    const ongoing = creativeWorkJsonLd(
      { ...p, period: { start: '2025-01', end: 'present' } },
      profile,
      SITE,
    );
    expect(ongoing).not.toHaveProperty('dateModified');
  });
});

describe('jsonLdScript', () => {
  it('escapes "<" so content cannot close the script element', () => {
    const out = jsonLdScript({ '@type': 'Thing', name: '</script><script>alert(1)</script>' });
    expect(out).not.toContain('<');
    expect(JSON.parse(out).name).toBe('</script><script>alert(1)</script>');
  });
});
