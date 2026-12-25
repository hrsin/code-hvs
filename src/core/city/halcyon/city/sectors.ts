import { Box3, type BufferGeometry, BundleGroup } from 'three/webgpu';
import type { Spot } from './plan';
import type { Bucket } from './kit';

export type Part = [Bucket, BufferGeometry];

export type Tint = [number, number, number];

/** Ground covered by a building: its middle, its turn, and half its width and depth. */
export interface Foot {
  x: number;
  z: number;
  turn: number;
  w: number;
  d: number;
}

export interface Sector {
  id: number;
  box: Box3;
  near: BundleGroup;
  close: boolean;
  towers: Spot[];
  lows: Spot[];
}

export interface Band {
  box: Box3;
  group: BundleGroup;
  towers: Spot[];
  lows: Spot[];
}
