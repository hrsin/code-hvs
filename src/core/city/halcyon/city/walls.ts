import {
  type BufferGeometry,
  type InstancedBufferGeometry,
  type Material,
  type Mesh,
  type Object3D,
  Vector3,
} from 'three/webgpu';
import { Solid, key, nearest } from './solid-shape';

const BLOCK = 60;

/** A copy of a design standing in the city. */
export interface Standing {
  shape: readonly BufferGeometry[];
  x: number;
  z: number;
  turn: number;
  sx: number;
  sy: number;
  reach: number;
  top: number;
}

interface Put {
  s: Solid;
  x: number;
  z: number;
  c: number;
  q: number;
  sx: number;
  sy: number;
  reach: number;
  top: number;
}

/**
 * Everything solid in the city, as it is drawn: real stages, ledges, arches and bridges, not boxes round them. A flying thing is a ball, or a few.
 * Because it is never allowed to move farther than its own radius between two looks, it cannot jump through a wall, however thin.
 */
export class Walls {
  private map = new Map<number, Put[]>();
  private wide: { s: Solid }[] = [];
  private shapes = new Map<readonly BufferGeometry[], Solid>();
  private v = new Array<number>(9).fill(0);
  private n = [0, 0, 0];
  private seen = new Set<Put>();
  constructor(
    standing: Iterable<Standing>,
    places: readonly Object3D[],
    soft: ReadonlySet<Material>,
  ) {
    for (const b of standing) {
      let s = this.shapes.get(b.shape);
      if (!s) this.shapes.set(b.shape, (s = new Solid(b.shape)));
      const p: Put = {
        s,
        x: b.x,
        z: b.z,
        c: Math.cos(b.turn),
        q: Math.sin(b.turn),
        sx: b.sx,
        sy: b.sy,
        reach: b.reach,
        top: b.top,
      };
      for (
        let i = Math.floor((b.x - b.reach) / BLOCK);
        i <= Math.floor((b.x + b.reach) / BLOCK);
        i++
      ) {
        for (
          let j = Math.floor((b.z - b.reach) / BLOCK);
          j <= Math.floor((b.z + b.reach) / BLOCK);
          j++
        ) {
          const h = key(i, 0, j);
          const l = this.map.get(h);
          if (l) l.push(p);
          else this.map.set(h, [p]);
        }
      }
    }
    for (const g of places) {
      const list: BufferGeometry[] = [];
      g.traverse((o) => {
        const m = o as Mesh;
        if (
          m.isMesh &&
          m.geometry.attributes.aCell &&
          !(m.geometry as InstancedBufferGeometry).isInstancedBufferGeometry &&
          !soft.has(m.material as Material)
        ) {
          list.push(m.geometry);
        }
      });
      if (list.length) this.wide.push({ s: new Solid(list) });
    }
  }
  /** How many pieces `prepare` sorts, at most. */
  get solids(): number {
    return this.wide.length + this.shapes.size;
  }
  /** Sorts everything, a piece at a time. Whatever has not had its turn when something comes near sorts itself then. */
  *prepare(): Generator<void> {
    for (const w of this.wide) {
      w.s.sort();
      yield;
    }
    for (const s of this.shapes.values()) {
      if (!s.ready) {
        s.sort();
        yield;
      }
    }
  }
  /** Every surface point closer than `r` to `p`: its distance and the way out. */
  private touch(
    p: Vector3,
    r: number,
    hit: (d: number, x: number, y: number, z: number) => void,
  ): void {
    const { v, n } = this;
    const test = () => {
      nearest(p.x, p.y, p.z, v, n);
      const x = p.x - n[0]!;
      const y = p.y - n[1]!;
      const z = p.z - n[2]!;
      const d = Math.sqrt(x * x + y * y + z * z);
      if (d < r) hit(d, x, y, z);
    };
    for (const w of this.wide) {
      w.s.near(p.x, p.y, p.z, r, r, (t, o) => {
        for (let i = 0; i < 9; i++) v[i] = t[o + i]!;
        test();
      });
    }
    this.seen.clear();
    for (let i = Math.floor((p.x - r) / BLOCK); i <= Math.floor((p.x + r) / BLOCK); i++) {
      for (let j = Math.floor((p.z - r) / BLOCK); j <= Math.floor((p.z + r) / BLOCK); j++) {
        for (const b of this.map.get(key(i, 0, j)) ?? []) {
          if (this.seen.has(b)) continue;
          this.seen.add(b);
          const dx = p.x - b.x;
          const dz = p.z - b.z;
          if (p.y - r > b.top || dx * dx + dz * dz > (b.reach + r) ** 2) continue;
          b.s.near(
            (dx * b.c - dz * b.q) / b.sx,
            p.y / b.sy,
            (dx * b.q + dz * b.c) / b.sx,
            r / b.sx,
            r / b.sy,
            (t, o) => {
              for (let k = 0; k < 9; k += 3) {
                const x = t[o + k]! * b.sx;
                const z = t[o + k + 2]! * b.sx;
                v[k] = x * b.c + z * b.q + b.x;
                v[k + 1] = t[o + k + 1]! * b.sy;
                v[k + 2] = z * b.c - x * b.q + b.z;
              }
              test();
            },
          );
        }
      }
    }
  }
  /** Distance from `p` to the nearest surface, or `r` if there is none within it. */
  gap(p: Vector3, r: number): number {
    let m = r;
    this.touch(p, r, (d) => {
      if (d < m) m = d;
    });
    return m;
  }
  /**
   * Moves a ball out of whatever it touches, deepest contact first, over and over, so that it comes to rest in corners. `push` receives the whole way moved.
   * Returns false if it is still stuck, which means there is no room for it here.
   */
  free(p: Vector3, r: number, push: Vector3): boolean {
    for (let k = 0; k < 10; k++) {
      let m = r - 1e-3;
      let x = 0;
      let y = 0;
      let z = 0;
      this.touch(p, r, (d, a, b, c) => {
        if (d < m) {
          m = d;
          x = a;
          y = b;
          z = c;
        }
      });
      if (m >= r - 1e-3) return true;
      if (m < 1e-5) return false;
      const f = (r - m) / m;
      p.x += x * f;
      p.y += y * f;
      p.z += z * f;
      push.x += x * f;
      push.y += y * f;
      push.z += z * f;
    }
    return this.gap(p, r) > r - 0.05;
  }
  private w = new Vector3();
  /** How far along the way from `a` to `b` a ball gets before it touches something, 0 to 1. */
  reach(a: Vector3, b: Vector3, r: number): number {
    const L = a.distanceTo(b);
    if (L < 1e-6) return 1;
    let s = 0;
    for (let k = 0; k < 60 && s < L; k++) {
      const g = this.gap(this.w.lerpVectors(a, b, s / L), r + 6) - r;
      if (g < 0.02) return Math.max(0, s - 0.05) / L;
      s += Math.max(0.05, g);
    }
    return Math.min(1, s / L);
  }
}
