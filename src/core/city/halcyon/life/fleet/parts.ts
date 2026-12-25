import * as THREE from 'three/webgpu';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

/** What a face is made of. `paint` and `second` take the vehicle's two colours, `neon` its accent light, `lit` is a warm cabin window. */
export const PARTS = [
  'paint',
  'second',
  'chrome',
  'glass',
  'head',
  'tail',
  'jet',
  'inside',
  'dark',
  'neon',
  'lit',
] as const;

export type Part = (typeof PARTS)[number];

export type V3 = [number, number, number];

/** 0 seen from a few metres, 1 traffic nearby, 2 distant strings of lights. */
export type Detail = 0 | 1 | 2;

export interface Lamp {
  p: V3;
  size: number;
}

export interface Shape {
  parts: Partial<Record<Part, THREE.BufferGeometry>>;
  heads: Lamp[];
  tails: Lamp[];
  seams: number[];
  wear: number;
  plate?: V3;
  flash: boolean;
  blackout: boolean;
  length: number;
}

/** The mirror image across x = 0, with its triangles turned so they still face outwards. */
export function flip(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const q = g.index ? g.toNonIndexed() : g.clone();
  const P = q.attributes.position!;
  const N = q.attributes.normal!;
  for (const [a, k] of [
    [P, -1],
    [N, -1],
  ] as const) {
    for (let i = 0; i < a.count; i++) a.setX(i, a.getX(i) * k);
  }
  for (const a of [P, N]) {
    for (let i = 0; i < a.count; i += 3) {
      const v = [a.getX(i + 1), a.getY(i + 1), a.getZ(i + 1)] as const;
      a.setXYZ(i + 1, a.getX(i + 2), a.getY(i + 2), a.getZ(i + 2));
      a.setXYZ(i + 2, ...v);
    }
  }
  return q;
}

/** Keeps the ends and an even spread of what lies between. */
export const thin = <A>(list: readonly A[], most: number): readonly A[] =>
  list.length <= most
    ? list
    : Array.from(
        { length: most },
        (_, i) => list[Math.round((i * (list.length - 1)) / (most - 1))]!,
      );

/** Shares corners between triangles wherever position and normal agree, so the graphics card works each one out once. */
export function weld(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const q = mergeVertices(g, 1e-4);
  if (q !== g) g.dispose();
  return q;
}
