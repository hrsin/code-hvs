import type { SignSpec } from '../signs';
import type { Livery } from '../fleet';
import { Group, type Mesh, type MeshStandardNodeMaterial, type Texture } from 'three/webgpu';
import { Movers } from '../fleet/mover';
import type { GlowGrid } from '../../engine/glow';
import { PORTAL } from '../../city/marks/hall-plan';
import { HALL, STATIONS } from '../../city/metro-plan';
import { PLATFORM, Y } from '../../city/metro-station';
import { CAR, carriage } from './carriage';
import { place, STOPS, trainAt } from './timetable';

/** One train to every stop, so each leaves as the one behind it does. */
const TRAINS = STOPS.length;
const CARS = 4;
/** How far a train leans into a bend: radians for each unit of bend, and at most. */
const LEAN = 6.5;
const MOST = 0.085;

/** Where people can stand and wait: the middle of each platform, and which way it lies. */
export const PLATFORMS = STATIONS.map(({ x, z, turn }) => ({ x, y: Y + PLATFORM, z, turn }));

const TEAL = [0.12, 0.85, 0.8] as const;
const GOLD = [1, 0.62, 0.2] as const;

export const STATION_SIGNS: readonly SignSpec[] = [
  ...STATIONS.flatMap(({ x, z, turn }) =>
    [-1, 1].map((e) => ({
      text: 'STARLINE',
      size: 1.5,
      colour: TEAL,
      vertical: true,
      x: x + Math.sin(turn) * e * 33.6,
      y: Y + 9,
      z: z + Math.cos(turn) * e * 33.6,
      turn,
    })),
  ),
  ...[1, -1].map((e) => ({
    text: 'GRAND STATION',
    size: 4,
    colour: GOLD,
    vertical: false,
    x: 0,
    y: 80.4,
    z: HALL.z + e * (PORTAL.front + 1.4),
    turn: e > 0 ? 0 : Math.PI,
  })),
];

const LIVERY: Livery = [
  [0.5, 0.47, 0.38],
  [0.4, 0.035, 0.025],
  [0.1, 0.8, 1],
];

/** The trains of the STARLINE. What stands still of it is in city/metro.ts. */
export class Monorail {
  readonly group = new Group();
  private ends: Movers;
  private middles: Movers;
  constructor(glow: GlowGrid, scans: Texture, coat: MeshStandardNodeMaterial | null = null) {
    const set = (end: boolean, n: number): Movers =>
      new Movers(carriage(end), Array<Livery>(TRAINS * n).fill(LIVERY), glow, scans, coat);
    this.ends = set(true, 2);
    this.middles = set(false, CARS - 2);
    this.group.add(this.ends.mesh, this.middles.mesh);
    this.update(0);
  }
  /** What moves, for the one capture of the city's shadows that must not contain it. */
  get moving(): readonly Mesh[] {
    return [this.ends.mesh, this.middles.mesh];
  }
  update(t: number): void {
    const { a, b } = this;
    for (let i = 0; i < TRAINS; i++) {
      const go = trainAt(i, t);
      for (let c = 0; c < CARS; c++) {
        const s = go - (c - (CARS - 1) / 2) * CAR;
        place(s + CAR * 0.36, a);
        place(s - CAR * 0.36, b);
        const x = (a.x + b.x) / 2;
        const z = (a.z + b.z) / 2;
        const yaw = Math.atan2(-(a.x - b.x), -(a.z - b.z));
        const lean = Math.max(-MOST, Math.min(MOST, ((a.bend + b.bend) / 2) * LEAN));
        if (c === 0) this.ends.put(i * 2, x, Y, z, yaw, 0, lean);
        else if (c === CARS - 1) this.ends.put(i * 2 + 1, x, Y, z, yaw + Math.PI, 0, -lean);
        else this.middles.put(i * (CARS - 2) + c - 1, x, Y, z, yaw, 0, lean);
      }
    }
  }
  private a = { x: 0, z: 0, bend: 0 };
  private b = { x: 0, z: 0, bend: 0 };
  dispose(): void {
    this.ends.dispose();
    this.middles.dispose();
    this.group.removeFromParent();
  }
}
