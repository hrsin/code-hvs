import type { Livery } from '../fleet';
import { Group, type Mesh, type MeshStandardNodeMaterial, type Texture } from 'three/webgpu';
import { Movers } from '../fleet/mover';
import type { GlowGrid } from '../../engine/glow';
import { liner } from './liner';

interface Course {
  name: string;
  livery: Livery;
  x: number;
  y: number;
  z: number;
  rx: number;
  rz: number;
  phase: number;
  way: 1 | -1;
}

/** Three slow rounds of the city. Each keeps well outside the camera's route and above every roof (tools/route.mjs checks both). */
export const COURSES: readonly Course[] = [
  {
    name: 'ORBIT AIR',
    livery: [
      [0.46, 0.43, 0.37],
      [0.34, 0.04, 0.03],
      [1, 0.62, 0.14],
    ],
    x: 420,
    y: 760,
    z: -560,
    rx: 330,
    rz: 620,
    phase: 1.15,
    way: 1,
  },
  {
    name: 'MERIDIA',
    livery: [
      [0.2, 0.3, 0.32],
      [0.42, 0.3, 0.1],
      [0.12, 0.85, 0.85],
    ],
    x: -640,
    y: 720,
    z: -330,
    rx: 360,
    rz: 760,
    phase: 3.6,
    way: -1,
  },
  {
    name: 'KAIROS',
    livery: [
      [0.42, 0.2, 0.08],
      [0.07, 0.065, 0.06],
      [1, 0.2, 0.06],
    ],
    x: 60,
    y: 800,
    z: -2500,
    rx: 900,
    rz: 420,
    phase: 1.9,
    way: 1,
  },
];

const PACE = 9;

export const courseAt = (c: Course, t: number): { x: number; z: number; yaw: number } => {
  const a = c.phase + (c.way * t * PACE) / ((c.rx + c.rz) / 2);
  const dx = -Math.sin(a) * c.rx * c.way;
  const dz = Math.cos(a) * c.rz * c.way;
  return { x: c.x + Math.cos(a) * c.rx, z: c.z + Math.sin(a) * c.rz, yaw: Math.atan2(-dx, -dz) };
};

export class Airships {
  readonly group = new Group();
  private ships: Movers[];
  constructor(glow: GlowGrid, scans: Texture, coat: MeshStandardNodeMaterial | null = null) {
    this.ships = COURSES.map((c) => new Movers(liner(c.name), [c.livery], glow, scans, coat));
    for (const s of this.ships) {
      s.mesh.castShadow = false;
      this.group.add(s.mesh);
    }
    this.update(0);
  }
  get moving(): readonly Mesh[] {
    return this.ships.map((s) => s.mesh);
  }
  update(t: number): void {
    COURSES.forEach((c, i) => {
      const p = courseAt(c, t);
      this.ships[i]!.put(
        0,
        p.x,
        c.y + Math.sin(t * 0.11 + i * 2) * 4,
        p.z,
        p.yaw,
        Math.sin(t * 0.17 + i) * 0.012,
        Math.sin(t * 0.13 + i) * 0.015 - c.way * 0.02,
      );
    });
  }
  dispose(): void {
    this.ships.forEach((s) => s.dispose());
    this.group.removeFromParent();
  }
}
