import { limbs } from './skill-signs';
import { Group, Mesh, MeshStandardNodeMaterial } from 'three/webgpu';
import { Skills } from './skills';
import { type Kit, norm, type P3 } from '../kit';
import type { SceneContent as Content } from '../../sections';
import { Rng } from '../../engine/rng';
import { Tracks } from './tracks';
import { lid, loft, polar, type Ring, windows } from '../forms';
import { garden, tube } from '../form-parts';
import { skyOpen, streetLight, U } from '../../engine/air';
import { SKINS } from '../skins';
import { T } from '../../engine/tsl';
import { trunk, chip, via, branch, crown } from './tree-parts';

const { varying, attribute, fract, exp, vec3, normalWorld, float, positionWorld, mix, smoothstep } =
  T;

export const TREE = {
  at: [150, 0, -760],
  r: 29,
  h: 420,
  branches: [283, 304, 325, 346, 367],
} as const;

/** Skills: a tower whose lattice is a circuit board grown into a tree. One branch, and one great chip, to each group. */
export class CircuitTree {
  readonly group = new Group();
  readonly skills: Skills;
  private bin: { dispose(): void }[] = [];
  /** `slim`: the signs two to a row, for a phone. */
  constructor(k: Kit, c: Content, slim = false) {
    const [X, , Z] = TREE.at;
    const back = k.at(X, 0, Z);
    const rng = new Rng(83);
    const tracks = new Tracks();
    const face = Math.atan2(40 - X, -640 - Z);
    const H = 384;
    this.body(k, rng, H);
    const out = (p: P3): P3 => norm(p[0], 0, p[2]);
    const on = (a: number, y: number, lift: number): P3 => {
      const r = trunk(y) + lift;
      return [Math.sin(a) * r, y, Math.cos(a) * r];
    };
    // tracks climb from the roots in pairs, stepping sideways at 45 degrees, and leave the trunk at a branch or run on into the crown
    const n = 34;
    for (let i = 0; i < n; i++) {
      let a = (i / n) * Math.PI * 2;
      let y: number;
      const pts: P3[] = [[Math.sin(a) * 58, 0.6, Math.cos(a) * 58], on(a, 9, 6)];
      const end = i % 3 === 0 ? 392 : TREE.branches[i % 5]! - 10 - (i % 4) * 5;
      const r = rng.fork(i);
      y = 9;
      a += 0;
      while (y < end) {
        const up = r.range(16, 46);
        const y1 = Math.min(end, y + up);
        pts.push(on(a, y1, 1.6));
        y = y1;
        if (y >= end) break;
        const side = r.chance(0.5) ? 1 : -1;
        const w = r.range(4, 10);
        for (let q = 1; q <= 3; q++) {
          pts.push(on(a + (side * w * q) / 3 / trunk(y), Math.min(end, y + (w * q) / 3), 1.6));
        }
        a += (side * w) / trunk(y);
        y = Math.min(end, y + w);
        if (r.chance(0.62)) via(k, on(a, y, 2.2), a, r.chance(0.45));
      }
      tracks.add(pts, i % 3 ? 1.0 : 1.7, 0.6, out);
    }
    // chips stand out from the trunk as balconies, with gold legs and a garden on top
    for (let i = 0; i < 26; i++) {
      const y = 46 + i * 8.8 + rng.range(-3, 3);
      const a = i * 2.4;
      const w = rng.range(6, 11);
      const d = rng.range(4.5, 6.5);
      const u = k.at(
        Math.sin(a) * (trunk(y) + d / 2 + 0.6),
        y,
        Math.cos(a) * (trunk(y) + d / 2 + 0.6),
        a,
      );
      chip(k, w, 1.7, d);
      garden(k, 0, 1.7, d * 0.18, w * 0.8, d * 0.34, 0.5, 1, rng, i % 3 ? 0 : 1);
      u();
    }
    TREE.branches.forEach((y, i) => branch(k, tracks, y, face, i, rng));
    limbs(k, c.skills, face, trunk, slim);
    crown(k, tracks, H, rng);
    back();
    this.skills = new Skills(c.skills, [X, 0, Z], face, slim);
    this.group.add(this.skills.afar);
    const g = tracks.build();
    const m = this.gold();
    const q = new Mesh(g, m);
    q.position.set(X, 0, Z);
    q.castShadow = q.receiveShadow = true;
    this.group.add(q);
    this.bin.push(g, m);
  }

  /** Brushed gold, with slow beads of light climbing it and a faint glow of their own after dark. */
  private gold(): MeshStandardNodeMaterial {
    const m = new MeshStandardNodeMaterial();
    const run = varying(attribute('aRun', 'float'));
    const s = fract(run.div(118).sub(U.time.mul(0.085)));
    const bead = exp(s.oneMinus().mul(-26)).add(exp(s.mul(-160)));
    const base = vec3(0.72, 0.47, 0.17);
    const n = normalWorld;
    m.colorNode = base;
    m.metalnessNode = float(0.9);
    m.roughnessNode = float(0.3);
    m.aoNode = skyOpen(positionWorld, n);
    m.emissiveNode = mix(vec3(1, 0.5, 0.14), vec3(1, 0.92, 0.7), smoothstep(0.2, 0.9, bead))
      .mul(bead.mul(2.4).add(0.07))
      .mul(U.lamps.mul(0.8).add(0.2))
      .add(base.mul(streetLight(positionWorld, n)).mul(0.6));
    return m;
  }

  private body(k: Kit, rng: Rng, H: number): void {
    const m = 28;
    const S = { ...SKINS.pearl, lit: 1.25 };
    const rings: Ring[] = Array.from({ length: 27 }, (_, i) => {
      const y = (i / 26) ** 1.12 * H;
      return { y, pts: polar(m, (a) => trunk(y) * (1 + 0.035 * Math.cos(a * 7))) };
    });
    const glass = windows(S, 0.37, 0.84);
    loft(
      k,
      rings,
      (j) => (j % 4 === 0 ? { surf: 'satinAluminium', drip: 3 } : glass),
      (j) => (j % 4 === 0 ? 'solid' : 'strip'),
    );
    lid(k, rings[26]!.pts, H, 'satinAluminium');
    // root buttresses and the planted ground between them
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2 + 0.17;
      const s = Math.sin(a);
      const c = Math.cos(a);
      let last: P3 = [s * 62, 0.4, c * 62];
      for (let q = 1; q <= 7; q++) {
        const t = q / 7;
        const y = 52 * t ** 1.9;
        const r = trunk(y) + 34 * (1 - t) ** 2.2;
        const p: P3 = [s * r, y, c * r];
        tube(k, last, p, 3.1 * (1 - t * 0.72), 'satinAluminium', 8);
        last = p;
      }
      garden(k, Math.sin(a + 0.35) * 46, 0.1, Math.cos(a + 0.35) * 46, 14, 14, 0.5, 1, rng, 4);
    }
    for (const y of [92, 168, 246]) {
      const q = polar(m, () => trunk(y) + 5.4);
      loft(
        k,
        [
          { y, pts: polar(m, () => trunk(y) + 1) },
          { y: y + 1.6, pts: q },
          { y: y + 2.7, pts: q },
        ],
        { surf: 'satinAluminium', drip: 0.3 },
      );
      lid(k, q, y + 2.4, 'grass');
      for (let i = 0; i < 12; i++) {
        const a = i * 0.524;
        garden(
          k,
          Math.sin(a) * (trunk(y) + 3.2),
          y + 2.4,
          Math.cos(a) * (trunk(y) + 3.2),
          3.4,
          3.4,
          0.4,
          1,
          rng,
          i % 2,
        );
      }
    }
  }
  dispose(): void {
    this.skills.dispose();
    this.bin.forEach((b) => b.dispose());
    this.group.removeFromParent();
  }
}
