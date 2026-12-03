/**
 * Astro side of the landing scroll ↔ camera binding: finds the `[data-scene-section]` blocks on
 * `/`, starts `createScrollScene` (core) with the ScrollTrigger driver, and is stopped before
 * every navigation. Owned by `scene.ts`, which decides what a waypoint change does to the camera.
 */
import { createScrollScene, type ScrollScene, type ScrollSection } from '@core/motion/scrollScene';
import { scrollTriggerDriver } from '@core/motion/scrollDriver';
import { LANDING_PATH } from '@core/scene/waypoints';
import type { WaypointName } from '@core/scene/types';

let active: ScrollScene | null = null;

export interface LandingScrollHooks {
  mode: 'scrub' | 'cut';
  scrub(progress: number): void;
  onWaypoint(name: WaypointName, initial: boolean): void;
}

const isLandingWaypoint = (name: string | undefined): name is WaypointName =>
  (LANDING_PATH as readonly string[]).includes(name ?? '');

/** Start on the current page if it has landing sections; returns whether it started. */
export function startLandingScroll(root: ParentNode, hooks: LandingScrollHooks): boolean {
  stopLandingScroll();
  const sections: ScrollSection[] = [];
  root.querySelectorAll<HTMLElement>('[data-scene-section]').forEach((el) => {
    const name = el.dataset.sceneSection;
    if (isLandingWaypoint(name)) sections.push({ name, el });
  });
  if (sections.length === 0) return false;
  active = createScrollScene({ sections, ...hooks, driver: scrollTriggerDriver() });
  return true;
}

export function stopLandingScroll(): void {
  active?.destroy();
  active = null;
}

/** The waypoint the landing scroll position asks for, or null when not on the landing page. */
export function landingWaypoint(): WaypointName | null {
  return active?.current() ?? null;
}
