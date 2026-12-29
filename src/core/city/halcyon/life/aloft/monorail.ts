import type { SignSpec } from '../signs';
import type { Livery } from '../fleet';
import {
  BundleGroup,
  Group,
  Mesh,
  type MeshStandardNodeMaterial,
  type Texture,
  Vector3,
} from 'three/webgpu';
import { Movers } from '../fleet/mover';
import type { Mats } from '../../city/block';
import type { GlowGrid } from '../../engine/glow';
import { CAR, carriage } from './carriage';
import { Kit } from '../../city/kit';
import { geometries } from '../../city/kit-geometry';
import { SOUTH, NORTH, track, Y, PLATFORM, STEPS, station, way } from './station';

const MIDDLE = (SOUTH + NORTH) / 2;

const TRAINS = 6;

const CARS = 4;

/** Six trains and six platforms, evenly spaced round the loop, so every train stops as every other does. */
const SLOT = track.length / TRAINS;

const HOLD = 9;

const RUN = 24;

const FIRST = SOUTH - MIDDLE;

export const STATIONS = [MIDDLE - SLOT, MIDDLE, MIDDLE + SLOT] as const;

/** Where people can stand and wait: the middle of each platform. */
export const PLATFORMS = STATIONS.map((z) => ({ x: 0, y: Y + PLATFORM, z }));

export const STATION_SIGNS: readonly SignSpec[] = STATIONS.flatMap((z) => [
  {
    text: 'STARLINE',
    size: 1.5,
    colour: [0.12, 0.85, 0.8],
    vertical: true,
    x: 0,
    y: Y + 9,
    z: z + 33.4,
    turn: 0,
  },
  {
    text: 'STARLINE',
    size: 1.5,
    colour: [0.12, 0.85, 0.8],
    vertical: true,
    x: 0,
    y: Y + 9,
    z: z - 33.4,
    turn: 0,
  },
]);

const LIVERY: Livery = [
  [0.5, 0.47, 0.38],
  [0.4, 0.035, 0.025],
  [0.1, 0.8, 1],
];

export class Monorail {
  readonly group = new Group();
  private ends: Movers;
  private middles: Movers;
  private bin: { dispose(): void }[] = [];
  constructor(
    near: Mats,
    glow: GlowGrid,
    scans: Texture,
    coat: MeshStandardNodeMaterial | null = null,
  ) {
    this.ends = new Movers(
      carriage(true),
      Array<Livery>(TRAINS * 2).fill(LIVERY),
      glow,
      scans,
      coat,
    );
    this.middles = new Movers(
      carriage(false),
      Array<Livery>(TRAINS * (CARS - 2)).fill(LIVERY),
      glow,
      scans,
      coat,
    );
    const k = new Kit();
    const still = new BundleGroup();
    way(k);
    for (const z of STATIONS) station(k, z);
    for (const [b, g] of geometries(k)) {
      const q = new Mesh(g, near[b]);
      q.frustumCulled = false;
      q.castShadow = q.receiveShadow = b !== 'lamp';
      still.add(q);
      this.bin.push(g);
    }
    this.group.add(still, this.ends.mesh, this.middles.mesh);
    this.update(0);
  }
  /** What moves, for the one capture of the city's shadows that must not contain it. */
  get moving(): readonly Mesh[] {
    return [this.ends.mesh, this.middles.mesh];
  }
  update(t: number): void {
    const f = t / (HOLD + RUN);
    const whole = Math.floor(f);
    const u = Math.min(1, ((f - whole) * (HOLD + RUN)) / RUN);
    const ease = u * u * u * (u * (u * 6 - 15) + 10);
    const go = (whole + ease) * SLOT + FIRST;
    const P = track.points;
    const L = track.length;
    for (let i = 0; i < TRAINS; i++) {
      for (let c = 0; c < CARS; c++) {
        const s = (((go + i * SLOT - (c - (CARS - 1) / 2) * CAR) % L) + L) % L;
        const at = (d: number): Vector3 => {
          const k = (((((s + d) % L) + L) % L) / L) * STEPS;
          const a = Math.floor(k);
          return this.v.lerpVectors(P[a]!, P[(a + 1) % STEPS]!, k - a);
        };
        const a = at(CAR * 0.36);
        const ax = a.x;
        const az = a.z;
        const b = at(-CAR * 0.36);
        const x = (ax + b.x) / 2;
        const z = (az + b.z) / 2;
        const yaw = Math.atan2(-(ax - b.x), -(az - b.z));
        if (c === 0) this.ends.put(i * 2, x, Y, z, yaw);
        else if (c === CARS - 1) this.ends.put(i * 2 + 1, x, Y, z, yaw + Math.PI);
        else this.middles.put(i * (CARS - 2) + c - 1, x, Y, z, yaw);
      }
    }
  }
  private v = new Vector3();
  dispose(): void {
    this.bin.forEach((b) => b.dispose());
    this.ends.dispose();
    this.middles.dispose();
    this.group.removeFromParent();
  }
}
