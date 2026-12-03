/**
 * Named camera poses as data, framing the phase-06 world (Brief §7.2): hero = deck view,
 * projects = billboards, experience = EV + battery tower, skills = workstation monitors,
 * contact = up toward the singularity.
 */
import type { Waypoint, WaypointName } from './types';

export const WAYPOINTS: Readonly<Record<WaypointName, Waypoint>> = {
  hero: { name: 'hero', position: [-1.5, 2.4, 8], target: [4, 4, -40], fov: 50 },
  projects: { name: 'projects', position: [2, 2.8, -1], target: [24, 10, -55], fov: 45 },
  experience: { name: 'experience', position: [1.5, 3.4, 4.5], target: [-8, -1.5, -9], fov: 45 },
  skills: { name: 'skills', position: [2.6, 1.6, 2.2], target: [4.6, 1.3, 0.9], fov: 45 },
  contact: { name: 'contact', position: [0, 1.6, 2], target: [26, 18, -115], fov: 55 },
  lab: { name: 'lab', position: [0, 6, 4], target: [230, 250, -1100], fov: 40 },
  notFound: { name: 'notFound', position: [0, 1.2, -3.6], target: [0, -60, -40], fov: 65 },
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
