import {
  Box3,
  Color,
  Raycaster,
  Vector2,
  Vector3,
  type Mesh,
  type PerspectiveCamera,
} from 'three/webgpu';
import { SOLIDS } from '../city/clearance';
import { LOWS, TOWERS, type Spot } from '../city/plan';
import type { SectionId } from '../sections';
import { U } from './air';
/** A place that can be pointed at: the space it fills, and which solids are its own body. */
interface Target {
  id: SectionId;
  box: Box3;
  own: RegExp;
}
const box = (x: number, y0: number, y1: number, z: number, w: number, d: number): Box3 =>
  new Box3(new Vector3(x - w / 2, y0, z - d / 2), new Vector3(x + w / 2, y1, z + d / 2));
const TARGETS: readonly Target[] = [
  { id: 'hero', box: box(0, 600, 1000, -1500, 300, 120), own: /Herald/ },
  { id: 'experience', box: box(88, 150, 420, 610, 96, 100), own: /Ledger/ },
  { id: 'projects', box: box(260, 93, 109, 120, 30, 30), own: /deck/ },
  { id: 'skills', box: box(150, 190, 425, -760, 76, 76), own: /Tree/ },
  { id: 'contact', box: box(-313, 460, 482, -240, 36, 42), own: /black tower/ },
];
interface Solid {
  x: number;
  z: number;
  c: number;
  s: number;
  w: number;
  d: number;
  y0: number;
  y1: number;
  name: string;
}
export interface Hover {
  id: SectionId;
  /** Page pixels, at the top of the landmark. */
  x: number;
  y: number;
}

/** Finds the landmark under the pointer, unless a building stands in the way, and lights it. */
export class Picker {
  private ray = new Raycaster();
  private solids: Solid[];
  private at = new Vector2();
  private asked = false;
  private hit: Target | null = null;
  private k = 0;
  private p = new Vector3();
  private last: Target | null = null;
  constructor(towers: readonly Spot[], lows: readonly Spot[]) {
    const put = (list: readonly Spot[], K: typeof TOWERS, f: number): Solid[] =>
      list.map((s) => {
        const k = K[s.kind]!;
        return {
          x: s.x,
          z: s.z,
          c: Math.cos(s.turn),
          s: Math.sin(s.turn),
          w: (k.w * s.sx) / 2,
          d: (k.d * s.sx) / 2,
          y0: 0,
          y1: k.h * s.sy * f,
          name: '',
        };
      });
    this.solids = [
      ...put(towers, TOWERS, 1.05),
      ...put(lows, LOWS, 1),
      ...SOLIDS.filter((s) => s.name !== 'monorail').map((s) => ({
        x: s.x,
        z: s.z,
        c: 1,
        s: 0,
        w: s.w / (s.round ? 2.4 : 2),
        d: s.d / (s.round ? 2.4 : 2),
        y0: s.y0,
        y1: s.y1,
        name: s.name,
      })),
    ];
  }
  /** Pointer position, -1 to 1 each way. */
  point(x: number, y: number): void {
    this.at.set(x, y);
    this.asked = true;
  }
  leave(): void {
    this.asked = false;
    this.hit = null;
  }
  /** Which of some meshes is under the pointer. */
  mesh(cam: PerspectiveCamera, list: readonly Mesh[]): Mesh | null {
    this.ray.setFromCamera(this.at, cam);
    return (
      (this.ray.intersectObjects(list as Mesh[], false)[0]?.object as Mesh | undefined) ?? null
    );
  }
  /** `here` is the stop we are at: its own landmark needs no signpost. Null while the camera is on its way. */
  look(cam: PerspectiveCamera, here: SectionId | null): void {
    if (!this.asked) return;
    this.asked = false;
    this.hit = null;
    if (!here) return;
    this.ray.setFromCamera(this.at, cam);
    const { origin: o, direction: d } = this.ray.ray;
    let near = 1e9;
    for (const t of TARGETS) {
      if (t.id === here) continue;
      const e = t.box.containsPoint(o) ? null : this.ray.ray.intersectBox(t.box, this.p);
      if (!e) continue;
      const far = e.distanceTo(o);
      if (far < near && !this.blocked(o, d, far, t.own)) {
        near = far;
        this.hit = t;
      }
    }
  }
  get target(): SectionId | null {
    return this.hit?.id ?? null;
  }
  /** Whether a building not named by `own` stands in the way within `far` metres. */
  blocked(o: Vector3, d: Vector3, far: number, own: RegExp): boolean {
    for (const b of this.solids) {
      if (b.name && own.test(b.name)) continue;
      const px = o.x - b.x;
      const pz = o.z - b.z;
      const ox = px * b.c - pz * b.s;
      const oz = px * b.s + pz * b.c;
      const dx = d.x * b.c - d.z * b.s;
      const dz = d.x * b.s + d.z * b.c;
      let t0 = 0.5;
      let t1 = far - 1;
      for (const [q, r, lo, hi] of [
        [ox, dx, -b.w, b.w],
        [oz, dz, -b.d, b.d],
        [o.y, d.y, b.y0, b.y1],
      ] as const) {
        if (Math.abs(r) < 1e-9) {
          if (q < lo || q > hi) t1 = -1;
          continue;
        }
        const a = (lo - q) / r;
        const e = (hi - q) / r;
        t0 = Math.max(t0, Math.min(a, e));
        t1 = Math.min(t1, Math.max(a, e));
      }
      if (t0 < t1) return true;
    }
    return false;
  }
  /** Fades the light up or down, and says where the label belongs. `glow` returns how lit the Herald should be, who is made of light and takes none. */
  update(
    cam: PerspectiveCamera,
    dt: number,
    time: number,
  ): { hover: Hover | null; herald: number } {
    if (this.hit) this.last = this.hit;
    this.k += ((this.hit ? 1 : 0) - this.k) * (1 - Math.exp(-dt * 9));
    const t = this.last;
    const beat = this.k * (0.85 + Math.sin(time * 3.2) * 0.15);
    if (t && t.id !== 'hero') {
      t.box.getCenter(U.hoverAt.value as Vector3);
      t.box.getSize(U.hoverHalf.value as Vector3).multiplyScalar(0.5);
      (U.hoverGlow.value as Color).setRGB(0.95, 0.6, 0.24).multiplyScalar(beat * 1.1);
    } else (U.hoverGlow.value as Color).setRGB(0, 0, 0);
    if (!this.hit) return { hover: null, herald: t?.id === 'hero' ? beat : 0 };
    const b = this.hit.box;
    this.p.set((b.min.x + b.max.x) / 2, b.max.y, (b.min.z + b.max.z) / 2).project(cam);
    return {
      hover: {
        id: this.hit.id,
        x: ((this.p.x + 1) / 2) * innerWidth,
        y: ((1 - this.p.y) / 2) * innerHeight,
      },
      herald: this.hit.id === 'hero' ? beat : 0,
    };
  }
}
