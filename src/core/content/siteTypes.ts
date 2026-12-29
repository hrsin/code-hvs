/**
 * Schemas for the site-wide parts of `src/content/content.yaml` (Brief §14).
 * Framework-free; re-exported from `./types`.
 */
import { z } from '../zod';
import { kebab, metricSchema, yearMonth } from './primitives';
import { FLAG_NAMES, type FlagName } from '../flags';

export const profileSchema = z.object({
  name: z.string().min(1),
  /** The handle that goes with the name: visible beside it, and its `alternateName` in the structured data. */
  brand: z.string().min(1),
  title: z.string().min(1),
  /** One-line value prop for the hero (Brief §9). */
  tagline: z.string().min(1),
  summary: z.string().min(1),
  location: z.string().min(1),
  /** Stored once here; socials and the contact page read it from the profile. */
  email: z.email(),
  /** `true` until the owner confirms the address is the one to publish. */
  _verify: z.boolean().optional(),
  domain: z.string().min(1),
  /** Path under `public/`. */
  resume: z.string().startsWith('/'),
});
export type Profile = z.infer<typeof profileSchema>;

const socialBase = { id: kebab, label: z.string().min(1), icon: z.string().min(1) };
/** `email` entries carry no address: it is resolved from `profile.email`. */
export const socialSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('link'), ...socialBase, url: z.url(), handle: z.string().min(1) }),
  z.object({ type: z.literal('email'), ...socialBase }),
]);
export const socialsSchema = z.object({ items: z.array(socialSchema).min(1) });
export type Social = z.infer<typeof socialSchema>;

export const achievementSchema = z.object({
  id: kebab,
  title: z.string().min(1),
  event: z.string().min(1).optional(),
  year: z.number().int().min(1900).max(2100).optional(),
  description: z.string().min(1),
  /** A prize, and not only a result: search engines are told of it as one. */
  award: z.boolean().default(false),
  /** A shorter telling for the city's narrow panels. */
  short: z.object({ title: z.string().min(1), text: z.string().min(1) }).optional(),
  metrics: z.array(metricSchema).default([]),
});
export const achievementsSchema = z.object({ items: z.array(achievementSchema) });
export type Achievement = z.infer<typeof achievementSchema>;

export const educationEntrySchema = z.object({
  id: kebab,
  institution: z.string().min(1),
  location: z.string().min(1).optional(),
  degree: z.string().min(1),
  period: z.object({ start: yearMonth, end: yearMonth.optional() }),
  grade: z.string().min(1).optional(),
  honors: z.array(z.string().min(1)).default([]),
});
export const educationSchema = z.object({ items: z.array(educationEntrySchema) });
export type Education = z.infer<typeof educationEntrySchema>;

const navLink = z.object({
  label: z.string().min(1),
  href: z.string().startsWith('/'),
});
export const navSchema = z.object({
  logo: navLink,
  items: z.array(navLink.extend({ variant: z.enum(['link', 'primary']).default('link') })).min(1),
  resume: navLink,
});
export type Nav = z.infer<typeof navSchema>;

// Flag names live in core/flags.ts (zod-free, safe in browser bundles); re-exported here so
// existing imports keep working.
export { FLAG_NAMES, type FlagName };
export const flagsSchema = z
  .object(
    Object.fromEntries(FLAG_NAMES.map((n) => [n, z.boolean()])) as Record<FlagName, z.ZodBoolean>,
  )
  .strict();
export type { Flags } from '../flags';
