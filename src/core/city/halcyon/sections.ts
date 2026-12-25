/** What the scene is told: the names of its five stops, and the shape of the words it shows. No facts here; those are in content.ts, or wherever the page around the scene keeps them. */
export type SectionId = 'hero' | 'experience' | 'projects' | 'skills' | 'contact';
export const SECTIONS: readonly SectionId[] = [
  'hero',
  'experience',
  'projects',
  'skills',
  'contact',
];
export interface Role {
  title: string;
  period: string;
  /** Short: the billboard has room for about 25 words. */
  points: string[];
}
export interface Project {
  id: string;
  name: string;
  colour: string;
  text: string;
  tags: string[];
  results: string[];
  /** One line about what the panel's picture shows. */
  demo: string;
  kind: string;
  site?: string;
}
export interface SkillGroup {
  name: string;
  items: string[];
}
/** The part of the page's content that stands in the city. */
export interface SceneContent {
  name: string;
  org: string;
  experience: Role[];
  projects: Project[];
  skills: SkillGroup[];
}
