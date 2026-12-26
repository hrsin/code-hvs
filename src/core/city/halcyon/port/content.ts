import type { SceneContent } from '../sections';
/** The parts of the live site's own content (its CityContent) that this city shows. */
export interface LiveContent {
  identity: { name: string };
  experience: { title: string; when: string; org: string; text: string }[];
  projects: {
    slug: string;
    name: string;
    kind: string;
    accent: string;
    tagline: string;
    tags: string[];
    demo?: string | undefined;
    detail: { highlights: { value: string; label: string }[]; link?: { href: string } | undefined };
  }[];
  skills: { title: string; items: { name: string }[] }[];
  /** The same groups with nothing taken out. The site's own `skills` leaves out the five in its tool belt, and no longer says which group they came from. */
  allSkills?: { title: string; items: { name: string }[] }[];
}
/** "Python (Tkinter, data pipelines)" becomes "Python": a sign has no room for what is in brackets. */
const short = (s: string): string => s.replace(/\s*\([^)]*\)\s*$/, '').trim();
/** Puts the live site's content into the shape the city reads. No wording is made here. */
export function sceneContent(c: LiveContent): SceneContent {
  return {
    name: c.identity.name,
    org: c.experience[0]?.org ?? '',
    // the summary of a role, a sentence to a point: the full list of what was done is too long for a pane
    experience: c.experience.map((r) => ({
      title: r.title,
      period: r.when.replace('—', '–'),
      points: r.text.split(/(?<=[.!?])\s+/).filter(Boolean),
    })),
    // a panel has room for two results
    projects: c.projects.map((p) => ({
      id: p.slug,
      name: p.name,
      kind: p.kind,
      colour: p.accent,
      text: p.tagline,
      tags: p.tags,
      results: p.detail.highlights.slice(0, 2).map((h) => `${h.value} ${h.label}`),
      demo: p.demo ?? '',
      ...(p.detail.link ? { site: p.detail.link.href } : {}),
    })),
    skills: (c.allSkills ?? c.skills).map((g) => ({
      name: g.title,
      items: g.items.map((i) => short(i.name)),
    })),
  };
}
