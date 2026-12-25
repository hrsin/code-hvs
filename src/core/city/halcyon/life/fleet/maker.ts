import * as THREE from 'three/webgpu';
import { loft, type Sec, tube } from '../loft';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  type Part,
  type Lamp,
  type V3,
  type Detail,
  flip,
  thin,
  type Shape,
  weld,
  PARTS,
} from './parts';

type XY = readonly [number, number];

/** Fittings that vanish into their surroundings from a few hundred metres. */
const SMALL: readonly Part[] = ['chrome', 'inside', 'jet', 'dark'];

/** Collects a vehicle's solids by material. Nose towards -z, one unit is one metre. */
export class Maker {
  readonly heads: Lamp[] = [];
  readonly tails: Lamp[] = [];
  seams: number[] = [];
  wear = 0.2;
  tag?: V3;
  flash = false;
  /** Windows too dark to see through, for bodies with nothing modelled inside. */
  blackout = false;
  private bins = new Map<Part, THREE.BufferGeometry[]>();
  constructor(readonly lod: Detail) {}
  /** Fewer sides with distance. */
  n(full: number): number {
    return this.lod === 2
      ? full > 30
        ? 12
        : 6
      : Math.max(6, Math.round(full * (this.lod ? 0.42 : 1)));
  }
  get fine(): boolean {
    return this.lod === 0;
  }
  get mid(): boolean {
    return this.lod < 2;
  }
  add(part: Part, g: THREE.BufferGeometry, twin = false): this {
    if (this.lod === 2) {
      g.computeBoundingSphere();
      if (g.boundingSphere!.radius < (SMALL.includes(part) ? 0.9 : 0.13)) {
        g.dispose();
        return this;
      }
    }
    for (const k of Object.keys(g.attributes)) {
      if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    }
    const flat = g.index ? g.toNonIndexed() : g;
    const list = this.bins.get(part) ?? [];
    list.push(flat);
    if (twin) list.push(flip(flat));
    this.bins.set(part, list);
    return this;
  }
  /** Smooth skin through cross sections. */
  skin(part: Part, s: readonly Sec[], sides = 40, twin = false, a0 = 0, a1 = 360): this {
    return this.add(
      part,
      loft(this.mid ? s : thin(s, 4), this.fine ? 7 : this.mid ? 2 : 1, this.n(sides), a0, a1),
      twin,
    );
  }
  /** Turned part along z: profile of [radius, z] from front to back. */
  turned(part: Part, x: number, y: number, profile: readonly XY[], sides = 28, twin = false): this {
    const g = new THREE.LatheGeometry(
      (this.mid ? profile : thin(profile, 4)).map(
        ([r, z]) => new THREE.Vector2(Math.max(r, 1e-4), z),
      ),
      this.n(sides),
    );
    g.rotateX(Math.PI / 2);
    g.translate(x, y, 0);
    return this.add(part, g, twin);
  }
  /** Turned part standing upright: profile of [radius, y] from bottom to top. */
  upright(
    part: Part,
    x: number,
    z: number,
    profile: readonly XY[],
    sides = 28,
    twin = false,
  ): this {
    const g = new THREE.LatheGeometry(
      (this.mid ? profile : thin(profile, 4)).map(
        ([r, y]) => new THREE.Vector2(Math.max(r, 1e-4), y),
      ),
      this.n(sides),
    );
    g.translate(x, 0, z);
    return this.add(part, g, twin);
  }
  box(
    part: Part,
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    twin = false,
    pitch = 0,
    roll = 0,
    yaw = 0,
  ): this {
    const g = new THREE.BoxGeometry(w, h, d);
    g.rotateX(pitch);
    g.rotateZ(roll);
    g.rotateY(yaw);
    g.translate(x, y, z);
    return this.add(part, g, twin);
  }
  ball(
    part: Part,
    r: number,
    x: number,
    y: number,
    z: number,
    s: V3 = [1, 1, 1],
    twin = false,
    sides = 20,
  ): this {
    const n = this.n(sides);
    const g = new THREE.SphereGeometry(r, n, Math.max(4, n >> 1));
    g.scale(...s);
    g.computeVertexNormals();
    g.translate(x, y, z);
    return this.add(part, g, twin);
  }
  /** Ring whose hole looks along z, or along x when `side` is set. */
  ring(
    part: Part,
    R: number,
    r: number,
    x: number,
    y: number,
    z: number,
    twin = false,
    side = false,
  ): this {
    const g = new THREE.TorusGeometry(R, r, this.fine ? 8 : 4, this.n(36));
    if (side) g.rotateY(Math.PI / 2);
    g.translate(x, y, z);
    return this.add(part, g, twin);
  }
  /** Drum lying across the vehicle. */
  drum(
    part: Part,
    r: number,
    w: number,
    x: number,
    y: number,
    z: number,
    twin = false,
    sides = 24,
  ): this {
    const g = new THREE.CylinderGeometry(r, r, w, this.n(sides));
    g.rotateZ(Math.PI / 2);
    g.translate(x, y, z);
    return this.add(part, g, twin);
  }
  pipe(part: Part, p: readonly V3[], r: number, twin = false, steps = 24): this {
    if (!this.mid) return this;
    return this.add(
      part,
      tube(p, r, this.fine ? steps : Math.max(p.length * 2, steps >> 2), false, this.fine ? 8 : 4),
      twin,
    );
  }
  /** Folded plate metal: cross sections of straight edges, given from the middle of the belly up the right side to the middle of the back. */
  folded(part: Part, sections: readonly { z: number; p: readonly XY[] }[]): this {
    const ring = sections.map(({ z, p }) =>
      [
        ...p,
        ...[...p]
          .reverse()
          .filter(([x]) => x > 1e-6)
          .map(([x, y]) => [-x, y] as const),
      ].map(([x, y]) => [x, y, z] as V3),
    );
    const T: number[] = [];
    const m = ring[0]!.length;
    const tri = (...v: V3[]) => {
      for (const q of v) T.push(...q);
    };
    for (let i = 0; i < ring.length - 1; i++) {
      for (let j = 0; j < m; j++) {
        const a = ring[i]![j]!;
        const b = ring[i]![(j + 1) % m]!;
        const c = ring[i + 1]![(j + 1) % m]!;
        const d = ring[i + 1]![j]!;
        tri(a, b, c);
        tri(a, c, d);
      }
    }
    for (const [r, front] of [
      [ring[0]!, true],
      [ring[ring.length - 1]!, false],
    ] as const) {
      const c: V3 = [0, r.reduce((s, q) => s + q[1], 0) / m, r[0]![2]];
      for (let j = 0; j < m; j++) {
        const a = r[j]!;
        const b = r[(j + 1) % m]!;
        if (front) tri(c, b, a);
        else tri(c, a, b);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(T, 3));
    g.computeVertexNormals();
    return this.add(part, g);
  }
  /** Flat plate cut to an outline. `fin` stands upright with the outline in [z, y]; otherwise it lies flat with the outline in [x, z]. */
  plate(
    part: Part,
    outline: readonly XY[],
    thick: number,
    at: number,
    fin: boolean,
    twin = false,
  ): this {
    const s = new THREE.Shape(outline.map(([a, b]) => new THREE.Vector2(fin ? -a : a, b)));
    const bevel = this.fine ? Math.min(0.02, thick * 0.3) : 0;
    const g = new THREE.ExtrudeGeometry(s, {
      depth: thick - bevel * 2,
      bevelEnabled: bevel > 0,
      bevelSize: bevel,
      bevelThickness: bevel,
      bevelSegments: 1,
      steps: 1,
    });
    g.translate(0, 0, -thick / 2 + bevel);
    if (fin) {
      g.rotateY(Math.PI / 2);
      g.translate(at, 0, 0);
    } else {
      g.rotateX(Math.PI / 2);
      g.translate(0, at, 0);
    }
    return this.add(part, g, twin);
  }
  /** Someone sitting: shoulders, head, and a hat or helmet. */
  rider(x: number, y: number, z: number, kind: 'hat' | 'helmet' | 'hair'): this {
    if (!this.mid) return this;
    this.ball('inside', 0.2, x, y, z, [1.15, 1.1, 0.75], false, 14).ball(
      'inside',
      0.1,
      x,
      y + 0.3,
      z - 0.02,
      [0.9, 1.15, 1],
      false,
      14,
    );
    if (kind === 'hat') {
      this.upright(
        'dark',
        x,
        z - 0.02,
        [
          [0, y + 0.36],
          [0.17, y + 0.36],
          [0.17, y + 0.38],
          [0.1, y + 0.39],
          [0.09, y + 0.48],
          [0, y + 0.49],
        ],
        16,
      );
    } else if (kind === 'helmet') {
      this.ball('second', 0.14, x, y + 0.32, z, [1, 1, 1.1], false, 16).box(
        'glass',
        0.2,
        0.08,
        0.06,
        x,
        y + 0.32,
        z - 0.13,
      );
    } else this.ball('dark', 0.115, x, y + 0.33, z + 0.03, [1, 1, 1], false, 14);
    return this;
  }
  /** Bolted-on machinery: a cluster of small boxes, caps and pipes over an area, the same every time for one seed. */
  greeble(
    x0: number,
    x1: number,
    y: number,
    z0: number,
    z1: number,
    count: number,
    seed: number,
    twin = false,
  ): this {
    if (!this.mid) return this;
    let s = seed;
    const r = () => {
      s = (s * 16807) % 2147483647;
      return s / 2147483647;
    };
    for (let i = 0; i < (this.fine ? count : count >> 2); i++) {
      const x = x0 + r() * (x1 - x0);
      const z = z0 + r() * (z1 - z0);
      const h = 0.05 + r() * 0.12;
      const k = r();
      if (k < 0.62) {
        this.box(
          k < 0.42 ? 'dark' : 'chrome',
          0.08 + r() * 0.2,
          h,
          0.08 + r() * 0.3,
          x,
          y + h / 2,
          z,
          twin,
        );
      } else {
        this.upright(
          k < 0.85 ? 'chrome' : 'dark',
          x,
          z,
          [
            [0.06, y],
            [0.06, y + h],
            [0.045, y + h + 0.02],
            [0, y + h + 0.02],
          ],
          12,
          twin,
        );
      }
    }
    return this;
  }
  head(x: number, y: number, z: number, size = 2, twin = true): this {
    this.heads.push({ p: [x, y, z], size });
    if (twin && x) this.heads.push({ p: [-x, y, z], size });
    return this;
  }
  tail(x: number, y: number, z: number, size = 1.5, twin = true): this {
    this.tails.push({ p: [x, y, z], size });
    if (twin && x) this.tails.push({ p: [-x, y, z], size });
    return this;
  }
  done(): Shape {
    const parts: Shape['parts'] = {};
    const box = new THREE.Box3();
    for (const [k, list] of this.bins) {
      const g = weld(mergeGeometries(list)!);
      g.computeBoundingBox();
      box.union(g.boundingBox!);
      list.forEach((q) => q.dispose());
      parts[k] = g;
    }
    return {
      parts,
      heads: this.heads,
      tails: this.tails,
      seams: this.seams,
      wear: this.wear,
      plate: this.tag,
      flash: this.flash,
      blackout: this.blackout,
      length: box.max.z - box.min.z,
    };
  }
}

/** One geometry with a part code per vertex, for instanced traffic. */
export function merged(s: Shape): THREE.BufferGeometry {
  const list = (Object.entries(s.parts) as [Part, THREE.BufferGeometry][]).map(([k, g]) => {
    g.setAttribute(
      'aKind',
      new THREE.BufferAttribute(
        new Float32Array(g.attributes.position!.count).fill(PARTS.indexOf(k)),
        1,
      ),
    );
    return g;
  });
  const g = mergeGeometries(list)!;
  list.forEach((q) => q.dispose());
  return g;
}
