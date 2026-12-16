import { lazy } from 'react';
import type { PageId } from './pages';

// The pages over the city, each its own chunk. `loadPage` fetches one ahead of showing it.
const load = {
  about: () => import('../about/AboutPage'),
  projects: () => import('../projects/ProjectsPage'),
  contact: () => import('../contact/ContactPage'),
};
export const loadPage = (id: PageId): Promise<unknown> => load[id]();

export const AboutPage = lazy(() => load.about().then((m) => ({ default: m.AboutPage })));
export const ProjectsPage = lazy(() => load.projects().then((m) => ({ default: m.ProjectsPage })));
export const ContactPage = lazy(() => load.contact().then((m) => ({ default: m.ContactPage })));
