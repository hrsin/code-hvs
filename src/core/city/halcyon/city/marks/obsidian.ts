import { BufferAttribute, BufferGeometry, Group, Mesh, type Texture } from 'three/webgpu';
import type { Kit, P3 } from '../kit';
import type { Rng } from '../../engine/rng';
import { at, M, TOWER } from './obsidian-plan';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { light, metal } from './obsidian-materials';
import { threads, glass } from './obsidian-glass';

/** The final building: glossy black glass wound round itself, with threads of light up its edges and one storey left open for the room. */
export class Obsidian {
  readonly group = new Group();
  private bin: { dispose(): void }[] = [];
  constructor(k: Kit, scans: Texture, rng: Rng) {
    const parts = [
      this.sheet(9, TOWER.floor - 1.1, 110),
      this.sheet(TOWER.floor + TOWER.storey + 1.1, TOWER.roof, 22),
      this.storey(),
      this.crown(),
    ];
    const g = mergeGeometries(parts)!;
    const m = glass(scans);
    parts.forEach((q) => q.dispose());
    const body = new Mesh(g, m);
    body.castShadow = body.receiveShadow = true;
    this.group.add(body);
    this.bin.push(g, m);
    const lines = threads();
    const lit = light();
    this.group.add(new Mesh(lines, lit));
    this.bin.push(lines, lit);
    metal(k, rng);
  }
  /** Glass wound between two heights, with smooth normals; `uv` runs in metres, round and up. */
  private sheet(y0: number, y1: number, n: number, top?: (a: number) => number): BufferGeometry {
    const P: number[] = [];
    const Nn: number[] = [];
    const Q: number[] = [];
    const I: number[] = [];
    for (let i = 0; i <= n; i++) {
      let u = 0;
      let last: P3 | null = null;
      for (let j = 0; j <= M; j++) {
        const a = (j / M) * Math.PI * 2;
        const y = y0 + ((top ? top(a) : y1) - y0) * (i / n);
        const p = at(a, y);
        const e = 0.02;
        const r = at(a + e, y);
        const l = at(a - e, y);
        const hi = at(a, y + 0.5);
        const lo = at(a, y - 0.5);
        const t: P3 = [r[0] - l[0], r[1] - l[1], r[2] - l[2]];
        const w: P3 = [hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]];
        const nx = w[1] * t[2] - w[2] * t[1];
        const ny = w[2] * t[0] - w[0] * t[2];
        const nz = w[0] * t[1] - w[1] * t[0];
        const L = Math.hypot(nx, ny, nz);
        const out = nx * (p[0] - TOWER.x) + nz * (p[2] - TOWER.z) > 0 ? 1 : -1;
        if (last) u += Math.hypot(p[0] - last[0], p[2] - last[2]);
        last = p;
        P.push(...p);
        Nn.push((nx / L) * out, (ny / L) * out, (nz / L) * out);
        Q.push(u, y);
        if (i < n && j < M) {
          const o = i * (M + 1) + j;
          I.push(o, o + M + 1, o + 1, o + 1, o + M + 1, o + M + 2);
        }
      }
    }
    return this.make(P, Nn, Q, I);
  }
  private make(P: number[], Nn: number[], Q: number[], I: number[]): BufferGeometry {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3));
    g.setAttribute('normal', new BufferAttribute(new Float32Array(Nn), 3));
    g.setAttribute('uv', new BufferAttribute(new Float32Array(Q), 2));
    g.setIndex(I);
    return g;
  }
  /** The room's own storey: straight walls, left open at the corner where the room is. */
  private storey(): BufferGeometry {
    const P: number[] = [];
    const Nn: number[] = [];
    const Q: number[] = [];
    const I: number[] = [];
    const h = TOWER.half;
    const y0 = TOWER.floor - 0.1;
    const y1 = TOWER.floor + TOWER.storey;
    const wall = (x0: number, z0: number, x1: number, z1: number, nx: number, nz: number): void => {
      const o = P.length / 3;
      const L = Math.hypot(x1 - x0, z1 - z0);
      P.push(x0, y0, z0, x1, y0, z1, x1, y1, z1, x0, y1, z0);
      for (let i = 0; i < 4; i++) Nn.push(nx, 0, nz);
      Q.push(0, y0, L, y0, L, y1, 0, y1);
      I.push(o, o + 1, o + 2, o, o + 2, o + 3);
    };
    const X = TOWER.x;
    const Z = TOWER.z;
    wall(X - h, Z - h, X - h, Z + h, -1, 0);
    wall(X - h, Z + h, X + h, Z + h, 0, 1);
    wall(X + h, Z + h, X + h, Z - h + 9.1, 1, 0);
    wall(X + h - 11.1, Z - h, X - h, Z - h, 0, -1);
    return this.make(P, Nn, Q, I);
  }
  /** Above the roof the skin runs on as a blade that climbs once round and ends in a point. */
  private crown(): BufferGeometry {
    return this.sheet(
      TOWER.roof,
      TOWER.top,
      5,
      (a) => TOWER.roof + 4 + (TOWER.top - TOWER.roof - 4) * (a / (Math.PI * 2)) ** 1.4,
    );
  }
  dispose(): void {
    this.bin.forEach((b) => b.dispose());
    this.group.removeFromParent();
  }
}
