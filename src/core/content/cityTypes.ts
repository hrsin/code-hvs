/** Schema of `city` in `src/content/content.yaml`: the wording and choices only the city UI needs. */
import { z } from '../zod';
import { kebab } from './primitives';

const text = z.string().min(1);
const titled = z.object({ title: text, text });
const step = z.object({ place: text, title: text, text: text.optional() });

export const citySchema = z.object({
  /** The three large figures. `from` + `value` must match a metric of that role. */
  stats: z.array(z.object({ from: kebab, value: text, label: text, short: text })).length(3),
  /** Skills shown as tools, apart from the groups (names from `skills`). */
  toolbelt: z.array(text),
  /** Skill name → shorter names for the helix, where the full one would not fit. */
  shortSkillNames: z.record(z.string(), z.array(text).min(1)),
  /** The home page's Experience section: a card per role, or one card with a timeline of them. */
  experienceCard: z.enum(['cards', 'timeline']),
  copy: z.object({
    gates: z.object({ said: text }),
    /** The bar of links at the top of the home page. `name`: what a screen reader says, where that is more. */
    ways: z.object({
      label: text,
      items: z
        .array(z.object({ label: text, name: text.optional(), href: z.string().startsWith('/') }))
        .min(1),
    }),
    flying: z.object({
      loading: text,
      failed: text,
      stages: z.object({
        ...{ start: text, plans: text, steel: text, towers: text },
        ...{ sky: text, lamps: text, trial: text, rest: text },
      }),
      modest: titled,
      slow: titled,
      anyway: text,
      stay: text,
    }),
    panels: z.object({
      contact: text,
      contactLede: text,
    }),
    /** The home page's headlines, a line to an entry. */
    headlines: z.object({
      experience: z.array(text).min(1),
      projects: z.array(text).min(1),
      skills: z.array(text).min(1),
      contact: z.array(text).min(1),
    }),
    selectedWork: text,
    about: z.object({
      intro: z.object({ text, story: text }),
      experienceTitle: text,
      strengths: z.object({ title: text, items: z.array(titled).min(1), tools: text, hint: text }),
      activity: z.object({ github: titled, hours: titled, hint: text }),
      goodToKnow: z.object({
        title: text,
        readers: z.array(
          z.object({
            who: text,
            text,
            link: z.object({ label: text, href: z.string().startsWith('/') }),
          }),
        ),
      }),
      contact: titled.extend({ button: text, done: text }),
      map: z.object({
        label: text,
        steps: z.array(step).length(3),
        pins: z
          .array(
            z.object({
              place: text,
              note: text,
              lon: z.number(),
              lat: z.number(),
              side: z.enum(['left', 'right']),
            }),
          )
          .min(1),
      }),
    }),
    /** The strip at the end of the pages. */
    footer: z.object({ text, link: text }),
    projectsPage: titled.extend({
      /** What stands under the projects: a line and a button to About. */
      more: z.object({ title: text, button: text }),
    }),
    contactPage: titled,
  }),
});
export type CityData = z.infer<typeof citySchema>;
