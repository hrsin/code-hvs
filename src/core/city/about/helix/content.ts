// The skills on the helix, with names short enough to stand beside a strand.
import { CONTENT } from '../../readContent';

export interface Skill {
  /** Keep it under about 24 characters, so it fits beside the helix on a phone. */
  name: string;
}
export interface SkillGroup {
  title: string;
  skills: Skill[];
}
export const groups: SkillGroup[] = CONTENT.helix;
