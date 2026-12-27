import type { Box3, BufferGeometry, Group } from 'three/webgpu';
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
  /** Its detail, in one or more recorded pieces. */
  near: Group;
  /** Whether its detail was built at all. */
  built: boolean;
  /** Holds the tower that frames the opening view. */
  framing: boolean;
  close: boolean;
  towers: Spot[];
  lows: Spot[];
}

/** Buildings that stand together, and the space they take up. */
export interface Stock {
  box: Box3;
  towers: Spot[];
  lows: Spot[];
}

export interface Band {
  box: Box3;
  /** Its silhouettes, in one or more recorded pieces. */
  group: Group;
  towers: Spot[];
  lows: Spot[];
}
