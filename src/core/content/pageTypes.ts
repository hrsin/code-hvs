/** Schema of `pages` in `src/content/content.yaml`: titles and descriptions, and the small pages. */
import { z } from '../zod';
import { dayDate } from './primitives';

const text = z.string().min(1);
/** `label` is the small line above the title on the picture shown when a link is shared. */
const page = z.object({ title: text, description: text, label: text });
/** `updated`: when the page's words last changed. Without it the sitemap gives no date. */
const found = page.extend({ updated: dayDate.optional() });

export const pagesSchema = z.object({
  /** What search engines and shared links show. `{name}` and `{orgs}` are filled in. */
  search: z.object({
    /** Its title is made from the profile (homeTitle). */
    home: z.object({ description: text, updated: dayDate.optional() }),
    about: found,
    projects: found,
    experience: found,
    skills: found,
    contact: found,
  }),
  privacy: page.extend({
    lede: text,
    choiceTitle: text,
    sections: z
      .array(
        z
          .object({ title: text, points: z.array(text).min(1).optional(), text: text.optional() })
          .refine((s) => s.points ?? s.text, { message: 'needs "points" or "text"' }),
      )
      .min(1),
  }),
  notFound: page.extend({ lede: text, button: text }),
});
export type PagesCopy = z.infer<typeof pagesSchema>;
export type SearchCopy = PagesCopy['search'];
