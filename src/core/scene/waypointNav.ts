/**
 * Where the camera is going (split from runtime.ts, phase 10 T7): the current waypoint and its
 * flight, framed for the canvas aspect (framing.ts), re-framed on resize, and the landing-page
 * scrub. A repeated request for the same destination keeps the flight already under way.
 */
import type { CameraRig } from './cameraRig';
import type { Engine } from './engine';
import { layoutFor, type frameWaypoint } from './framing';
import type { SceneHandle, WaypointName } from './types';
import { LANDING_PATH } from './waypoints';

export interface WaypointNav {
  setWaypoint: SceneHandle['setWaypoint'];
  scrubPath: SceneHandle['scrubPath'];
}

export function createWaypointNav(opts: {
  engine: Engine;
  rig: CameraRig;
  /** Waypoint → camera pose for the current aspect. */
  framed: (name: WaypointName) => ReturnType<typeof frameWaypoint>;
  start: WaypointName;
  isDisposed: () => boolean;
}): WaypointNav {
  const { engine, rig, framed, isDisposed } = opts;
  let waypoint: { name: WaypointName | null; flight: Promise<void> } = {
    name: opts.start,
    flight: Promise.resolve(),
  };
  // Re-frame on resize once the camera is parked (a flight in progress keeps its aim; the
  // next resize or navigation corrects it). Every resize, not only layout flips, since the
  // focus offset depends on the exact aspect.
  let flying = false;
  const track = (flight: Promise<void>) => {
    flying = true;
    void flight.then(() => (flying = waypoint.flight !== flight));
    return flight;
  };
  let lastLayout = layoutFor(engine.camera.aspect);
  engine.onResize(() => {
    const layout = layoutFor(engine.camera.aspect);
    if (waypoint.name && (!flying || layout !== lastLayout)) {
      waypoint = {
        name: waypoint.name,
        flight: track(rig.flyTo(framed(waypoint.name), { instant: true })),
      };
    }
    lastLayout = layout;
  });

  return {
    setWaypoint(name, flyOpts) {
      if (isDisposed()) return Promise.resolve();
      // Same destination again (adapters call this on several router events): keep the flight.
      if (name === waypoint.name && !flyOpts?.instant) return waypoint.flight;
      const flight = track(rig.flyTo(framed(name), flyOpts));
      waypoint = { name, flight };
      return flight;
    },
    scrubPath(progress, path = LANDING_PATH) {
      if (isDisposed()) return;
      waypoint = { name: null, flight: Promise.resolve() };
      rig.scrubPath(progress, path.map(framed));
    },
  };
}
