/**
 * Named camera poses as data. Values frame the phase-05 test scene; phase 06 retunes them to the
 * real props (hero = deck view, projects = billboards, experience = EV + battery tower,
 * skills = workstation monitors, contact = up toward the singularity, Brief §7.2).
 */
import type { Waypoint, WaypointName } from './types';

export const WAYPOINTS: Readonly<Record<WaypointName, Waypoint>> = {
  hero: { name: 'hero', position: [0, 3, 10], target: [0, 2.5, -6], fov: 50 },
  projects: { name: 'projects', position: [-4, 2.5, 2.5], target: [-4, 1.5, -6], fov: 45 },
  experience: { name: 'experience', position: [0, 4, -1], target: [0, 2.5, -9], fov: 45 },
  skills: { name: 'skills', position: [4.5, 2, -1], target: [4, 1.2, -6], fov: 45 },
  contact: { name: 'contact', position: [5, 1.5, -4], target: [7, 6, -12], fov: 55 },
  lab: { name: 'lab', position: [0, 8, 6], target: [0, 10, -20], fov: 60 },
  notFound: { name: 'notFound', position: [0, 1, 14], target: [0, 0.5, -30], fov: 65 },
};

/** The landing page's scroll dolly order (Brief §7.2). */
export const LANDING_PATH: readonly WaypointName[] = [
  'hero',
  'projects',
  'experience',
  'skills',
  'contact',
];

export function getWaypoint(name: WaypointName): Waypoint {
  return WAYPOINTS[name];
}
