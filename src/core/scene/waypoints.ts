/**
 * Named camera poses as data, framing the phase-06 world (Brief §7.2): hero = deck view,
 * projects = billboards, experience = EV + battery tower, skills = workstation monitors,
 * contact = up toward the singularity. `focus` is placed clear of the DOM text by
 * `frameWaypoint` (framing.ts) for the live aspect; `target` is the unframed look-at.
 */
import type { Waypoint, WaypointName } from './types';

export const WAYPOINTS: Readonly<Record<WaypointName, Waypoint>> = {
  // Deck view: workstation lower right, singularity over the vista; text keeps the left third.
  hero: {
    name: 'hero',
    position: [-2, 2.8, 9],
    target: [12, 16, -60],
    focus: [12, 16, -60],
    fov: 50,
  },
  // The four project billboards hanging over the street.
  projects: {
    name: 'projects',
    position: [4, 3.2, -2],
    target: [36, 14, -81],
    focus: [36, 14, -81],
    fov: 45,
  },
  // The EV on its pad, with the battery tower rising behind it.
  experience: {
    name: 'experience',
    position: [1.5, 3.4, 4.5],
    target: [-5.8, 0.8, -2.4],
    focus: [-5.8, 0.8, -2.4],
    fov: 45,
  },
  // Over the chair's shoulder onto the live monitors.
  skills: {
    name: 'skills',
    position: [3.39, 1.8, 4.21],
    target: [4.71, 1.42, 0.76],
    focus: [4.71, 1.42, 0.76],
    fov: 40,
  },
  // Up toward the singularity.
  contact: {
    name: 'contact',
    position: [0, 1.6, 2],
    target: [230, 250, -1100],
    focus: [230, 250, -1100],
    fov: 55,
  },
  lab: {
    name: 'lab',
    position: [0, 6, 4],
    target: [230, 250, -1100],
    focus: [230, 250, -1100],
    fov: 40,
  },
  // "Signal lost": over the deck edge into the street haze.
  notFound: {
    name: 'notFound',
    position: [0, 1.2, -3.6],
    target: [0, -60, -40],
    focus: [0, -60, -40],
    fov: 65,
  },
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
