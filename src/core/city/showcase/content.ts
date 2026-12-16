// The projects, for the 3D cards, the project pages and the Projects panel. Any number from 3 up
// works (the carousel wraps).
import { CONTENT } from '../readContent';
import type { CardProject } from '../contentTypes';

export type { Detail, Visual } from '../contentTypes';
export type Project = CardProject;

export const PROJECTS: Project[] = CONTENT.projects;
export const HEADING = CONTENT.copy.selectedWork;
export const SUBHEADING = `${PROJECTS.length} projects`;
export const projectIndex = (slug: string | null) => PROJECTS.findIndex((p) => p.slug === slug);
