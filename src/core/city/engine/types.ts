import type * as THREE from 'three';
import type { Tier } from './quality';

export interface FrameCtx {
  dt: number;
  t: number;
  camera: THREE.PerspectiveCamera;
  /** 0..1 how close to street level the camera is (1 = on the street). */
  street: number;
  /** Damped scroll position on the timeline, in screens (what the camera is showing). */
  scroll: number;
}

/** A piece of the world. Geometry/material disposal is done by traversing the scene. */
export interface Part {
  object: THREE.Object3D;
  update?(ctx: FrameCtx): void;
  setTier?(tier: Tier): void;
  /** The night → day blend changed (0..1): for what the shared uniforms can't reach. */
  day?(d: number): void;
  /** Extra GPU resources not reachable through the scene graph (render targets, canvas textures). */
  dispose?(): void;
}

/** The north (+Z, up-town) face of a front-row tower's base: it faces the camera as it travels south. */
export interface NorthFace {
  x: number;
  z: number;
  w: number;
  h: number;
}

/** A rooftop billboard slot: a big sign standing on a roof edge. */
export interface RoofSign {
  x: number;
  y: number;
  z: number;
  rotY: number;
  w: number;
}

/** A facade facing the avenue, used to hang neon signs. */
export interface Facade {
  x: number; // plane x
  nx: 1 | -1; // normal toward the avenue
  z0: number;
  z1: number;
  h: number;
}
