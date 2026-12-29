/** Small zod building blocks shared by the content schemas. Framework-free. */
import { z } from '../zod';

/** The day a page's words last changed; the sitemap's `lastmod`. */
export const dayDate = z.iso.date('must be a date such as 2026-12-29');

/** kebab-case id: used for slugs, anchors and ids so they are URL-safe. */
export const kebab = z
  .string()
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'must be kebab-case (a-z, 0-9, -)');

/** `YYYY-MM`, e.g. `2025-03`. Months keep dates honest to the resume's precision. */
export const yearMonth = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'must be YYYY-MM');

/**
 * A number-led result such as `{ value: "20x", label: "faster processing" }`.
 * `headline` (1–3) promotes it to the hero stats (Brief §9) in that position.
 */
export const metricSchema = z.object({
  value: z.string().min(1),
  label: z.string().min(1),
  headline: z.number().int().min(1).max(3).optional(),
});
export type Metric = z.infer<typeof metricSchema>;
