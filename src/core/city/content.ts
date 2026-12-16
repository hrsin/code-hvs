// The content for the panels and the 3D holograms, under neon-deck's names. The facts and the
// wording live in src/content; see core/content/cityContent.ts for how they get here.
import { CONTENT } from './readContent';
import type { CardProject } from './contentTypes';

export type { Credit, Role, SkillGroup } from './contentTypes';

export const {
  identity,
  /** Newest first. The Experience hologram has room for exactly three. */
  experience,
  /** Exactly three, with values of about 4 characters: the hologram draws them very large. */
  stats,
  awards,
  education,
  /** The Skills hologram shows the first two of each group; the panel shows them all. */
  skills,
  toolbelt,
  copy,
  titles,
} = CONTENT;

export interface Project {
  id: string;
  title: string;
  kicker: string;
  text: string;
  tags: string[];
  metric?: string | undefined;
}
export const statText = (s: CardProject['stat']) =>
  s && `${s.prefix ?? ''}${s.value.toFixed(s.decimals)}${s.suffix ?? ''}`;
export const projects: Project[] = CONTENT.projects.map((p) => ({
  id: p.slug,
  title: p.name,
  kicker: p.kind,
  text: p.tagline,
  tags: p.tags,
  metric: p.stat && `${statText(p.stat)} ${p.stat.label}`,
}));

/** One large line for each flight between sections, in order (ui/city/type/FlightLines.tsx). */
export const flightLines = copy.flightLines;

export interface Section {
  id: 'hero' | 'about' | 'projects' | 'skills' | 'contact';
  label: string;
  index: string;
}
export const sections: Section[] = [
  { id: 'hero', label: 'Arrival', index: '00' },
  { id: 'about', label: 'Experience', index: '01' },
  { id: 'projects', label: 'Projects', index: '02' },
  { id: 'skills', label: 'Skills', index: '03' },
  { id: 'contact', label: 'Contact', index: '04' },
];
