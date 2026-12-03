/**
 * Camera rig: "the camera is the user's mouse" (Brief §7.2). A base pose (position, target,
 * fov) is animated by `flyTo` (GSAP) or placed by `scrubPath` (CatmullRom spline); each frame
 * the damped look input adds yaw/pitch and a small positional parallax on top of it.
 */
import { ease as tokenEase } from '@core/motion/easing';
import { clamp, lerp } from '@core/utils/math';
import { durMs } from '@design/generated/tokens';
import gsap from 'gsap';
import { CatmullRomCurve3, Vector3, type PerspectiveCamera } from 'three';
import { damp, LOOK, lookToAngles, lookToParallax, type Look } from './cameraMath';
import type { LookInput } from './cameraInput';
import type { Waypoint, WaypointOptions } from './types';

export interface CameraRig {
  flyTo(wp: Waypoint, opts?: WaypointOptions): Promise<void>;
  /** Place the base pose along a spline through `waypoints` (0–1). */
  scrubPath(progress: number, waypoints: readonly Waypoint[]): void;
  update(dt: number, elapsed: number): void;
  /** Current base pose (without look offsets), for tests and debugging. */
  pose(): Readonly<Pose>;
  dispose(): void;
}

interface Pose {
  px: number;
  py: number;
  pz: number;
  tx: number;
  ty: number;
  tz: number;
  fov: number;
}

export interface CameraRigOptions {
  start: Waypoint;
  reducedMotion: boolean;
  input: LookInput;
  /** Clock for flights (ms); injectable for tests. */
  now?: () => number;
}

const UP = new Vector3(0, 1, 0);

function poseOf(wp: Waypoint): Pose {
  const [px, py, pz] = wp.position;
  const [tx, ty, tz] = wp.target;
  return { px, py, pz, tx, ty, tz, fov: wp.fov };
}

export function createCameraRig(camera: PerspectiveCamera, opts: CameraRigOptions): CameraRig {
  const pose = poseOf(opts.start);
  const smooth: Look = { x: 0, y: 0 };
  let tween: gsap.core.Tween | null = null;
  let settle: (() => void) | null = null;
  // Flights are paused tweens whose progress follows our own clock from the moment flyTo is
  // called. GSAP's ticker runs with lagSmoothing(0) (Lenis); after a long main-thread task its
  // global time is stale, so a free-running tween would start "in the past" and skip ahead.
  const now = opts.now ?? (() => performance.now());
  let flight = { start: 0, ms: 1 };
  let curves: { key: string; pos: CatmullRomCurve3; tgt: CatmullRomCurve3 } | null = null;
  const base = new Vector3();
  const target = new Vector3();
  const dir = new Vector3();
  const right = new Vector3();
  const up = new Vector3();

  const stop = () => {
    tween?.kill();
    tween = null;
    settle?.(); // a superseded flight still resolves, so awaiting code never hangs
    settle = null;
  };

  const rig: CameraRig = {
    flyTo(wp, o = {}) {
      stop();
      const to = poseOf(wp);
      const duration = o.duration ?? durMs.cinematic;
      if (opts.reducedMotion || o.instant || duration <= 0) {
        Object.assign(pose, to);
        return Promise.resolve();
      }
      return new Promise<void>((resolve) => {
        settle = resolve;
        flight = { start: now(), ms: duration };
        tween = gsap.to(pose, {
          ...to,
          paused: true,
          duration: duration / 1000,
          ease: o.ease ?? tokenEase('in-out'),
          overwrite: true,
          onComplete: () => {
            tween = null;
            settle = null;
            resolve();
          },
        });
      });
    },

    scrubPath(progress, waypoints) {
      if (waypoints.length === 0) return;
      stop();
      const last = waypoints.length - 1;
      let p = clamp(progress, 0, 1);
      // Reduced motion: a static camera per waypoint, so snap instead of gliding.
      if (opts.reducedMotion) p = Math.round(p * last) / Math.max(last, 1);
      if (last === 0) {
        Object.assign(pose, poseOf(waypoints[0]!));
        return;
      }
      const key = waypoints.map((w) => w.name).join('>');
      if (curves?.key !== key) {
        const v = (t: readonly number[]) => new Vector3(t[0], t[1], t[2]);
        curves = {
          key,
          pos: new CatmullRomCurve3(waypoints.map((w) => v(w.position))),
          tgt: new CatmullRomCurve3(waypoints.map((w) => v(w.target))),
        };
      }
      // getPoint (not getPointAt): both curves are parameterised by waypoint index, so the
      // position and the target pass through the same waypoint at the same progress.
      const a = curves.pos.getPoint(p);
      const b = curves.tgt.getPoint(p);
      const seg = Math.min(Math.floor(p * last), last - 1);
      const f = p * last - seg;
      Object.assign(pose, {
        px: a.x,
        py: a.y,
        pz: a.z,
        tx: b.x,
        ty: b.y,
        tz: b.z,
        fov: lerp(waypoints[seg]!.fov, waypoints[seg + 1]!.fov, f),
      });
    },

    update(dt, elapsed) {
      if (tween) tween.progress(Math.min(1, (now() - flight.start) / flight.ms));
      const goal = opts.input.target(elapsed);
      smooth.x = damp(smooth.x, goal.x, LOOK.damping, dt);
      smooth.y = damp(smooth.y, goal.y, LOOK.damping, dt);
      const { yaw, pitch } = lookToAngles(smooth);
      const [ox, oy] = lookToParallax(smooth);

      base.set(pose.px, pose.py, pose.pz);
      target.set(pose.tx, pose.ty, pose.tz);
      dir.subVectors(target, base);
      right.crossVectors(dir, UP).normalize();
      up.crossVectors(right, dir).normalize();
      camera.position.copy(base).addScaledVector(right, ox).addScaledVector(up, oy);
      dir.applyAxisAngle(UP, yaw).applyAxisAngle(right, pitch);
      camera.lookAt(target.copy(camera.position).add(dir));
      if (camera.fov !== pose.fov) {
        camera.fov = pose.fov;
        camera.updateProjectionMatrix();
      }
    },

    pose: () => pose,

    dispose() {
      stop();
      opts.input.dispose();
    },
  };
  return rig;
}
