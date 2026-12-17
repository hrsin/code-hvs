import { PROJECTS } from '../showcase/content';

export type View = 'wall' | 'grid';
export const ALL = 'All';

/** How the projects page was left, so that coming back from a project finds it the same. */
export const memory: { view: View; field: string; slug: string } = {
  view: 'wall',
  field: ALL,
  slug: PROJECTS[0]?.slug ?? '',
};

/** The fields to choose from, each with how many projects it has. */
export function fields(
  projects: readonly { fields: readonly string[] }[],
): { name: string; count: number }[] {
  const names = [...new Set(projects.flatMap((p) => p.fields))];
  return [ALL, ...names].map((name) => ({ name, count: inField(projects, name).length }));
}

export const inField = <P extends { fields: readonly string[] }>(
  projects: readonly P[],
  field: string,
): readonly P[] => (field === ALL ? projects : projects.filter((p) => p.fields.includes(field)));

/** The picture a project is being opened from, for its page to grow out of. Taken once. */
let opening: DOMRect | null = null;
export function openFrom(box: DOMRect | null): void {
  opening = box;
}
export function takeOpening(): DOMRect | null {
  const box = opening;
  opening = null;
  return box;
}
