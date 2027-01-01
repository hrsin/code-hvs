import { LAMP_0, LAMP_GAP, standard } from './street';
import {
  Box3,
  type BufferGeometry,
  BundleGroup,
  type Camera,
  Frustum,
  Group,
  Matrix4,
  Mesh,
  Vector3,
} from 'three/webgpu';
import type { Post } from '../life/walks';
import type { Mats } from './block';
import type { Recorded } from '../engine/prepare';
import type { Rng } from '../engine/rng';
import { type Bucket, Kit, type P3 } from './kit';
import { geometries } from './kit-geometry';
import { repeat } from './repeat';
import type { Job, Shown } from './later';
import { bush, tree } from './parts';
import { R, HERALD_Z, shelter, kiosk, plaza } from './avenue-parts';
import { RIVER } from './corridors';

/** The hand-built part of the canyon floor runs between these two z. Everything north and south of it comes from here, in pieces one lamp long. */
export const FLOOR: [number, number] = [LAMP_0 - LAMP_GAP / 2, LAMP_0 + LAMP_GAP * 37.5];

const OUT = 68;

const SOUTH = 1690;

const NORTH = -2760;

/** Metres at which a stretch changes between full street furniture and plain shapes, at most. */
const NEAR = 240;

/** Metres from the Herald's tower to the last lamp of the avenue on either side: the river's ring and its quay lie between. */
const SHORE = RIVER.outer + RIVER.quay + 11;

const HOLD = 40;

/** What a piece of street carries: trees, a tram shelter and kiosk, a crossing, or a clear middle for a transit hall. */
type Kind = 'trees' | 'stop' | 'crossing' | 'hall';

interface Stretch {
  box: Box3;
  /** Whether its street furniture is there yet. */
  built: boolean;
  near: BundleGroup;
  far: BundleGroup;
  close: boolean;
}

/** The canyon floor beyond the corner, and the round plaza where its lanes part about the Herald's tower. */
export class Avenue {
  readonly group = new Group();
  triangles = 0;
  /** Whatever stands in a walker's way. */
  readonly posts: Post[] = [];
  private stretches: Stretch[] = [];
  /** Street furniture that the page's route never comes near enough to show. */
  readonly later: Job[] = [];
  private bin: { dispose(): void }[] = [];
  private view = new Matrix4();
  private frustum = new Frustum();
  private readonly near: number;

  constructor(
    far: Mats,
    near: Mats,
    private rng: Rng,
    halls: readonly number[],
    halos: P3[],
    detail: number,
    shown: Shown = () => true,
  ) {
    this.near = Math.min(NEAR, detail);
    // five lamps to a module, so the whole canyon is a few dozen draws; single pieces fill what is left over
    const shapes = new Map<
      string,
      { parts: [Bucket, BufferGeometry][]; n: number; posts: Post[] }
    >();
    const make = (name: string, kinds: readonly Kind[]) => {
      for (const full of [true, false]) {
        const k = new Kit();
        const own: Post[] = [];
        kinds.forEach((kind, i) => {
          const back = k.at(0, 0, (i - (kinds.length - 1) / 2) * LAMP_GAP);
          const z = (i - (kinds.length - 1) / 2) * LAMP_GAP;
          own.push(...this.piece(k, kind, full, i).map((p) => ({ ...p, z: p.z + z })));
          back();
        });
        shapes.set(`${name} ${full}`, { parts: [...geometries(k)], n: k.triangles, posts: own });
      }
    };
    make('five', ['trees', 'stop', 'trees', 'crossing', 'trees']);
    make('hall', ['hall', 'hall', 'hall', 'crossing', 'hall']);
    make('one', ['trees']);
    for (const s of shapes.values()) for (const [, g] of s.parts) this.bin.push(g);

    const all: { z: number; name: string; half: number }[] = [];
    const fill = (from: number, step: 1 | -1, end: number) => {
      const z = (i: number) => LAMP_0 + i * LAMP_GAP;
      const past = (v: number) => (step > 0 ? v > end : v < end);
      let i = from;
      while (!past(z(i))) {
        const five = !past(z(i + step * 4));
        const n = five ? 5 : 1;
        const mid = (z(i) + z(i + step * (n - 1))) / 2;
        all.push({
          z: mid,
          half: (n * LAMP_GAP) / 2,
          name: !five ? 'one' : halls.some((h) => Math.abs(h - mid) < 78) ? 'hall' : 'five',
        });
        for (let j = 0; j < n; j++) {
          for (const s of [-1, 1]) halos.push([s * (R + 1.2), 6.5, z(i + step * j)]);
        }
        i += step * n;
      }
    };
    fill(38, 1, SOUTH);
    fill(-1, -1, HERALD_Z + SHORE);
    fill(Math.floor((HERALD_Z - SHORE - LAMP_0) / LAMP_GAP), -1, NORTH);
    const runs = new Map<number, typeof all>();
    for (const p of all) {
      const k = Math.floor(p.z / 330);
      runs.set(k, [...(runs.get(k) ?? []), p]);
    }
    for (const run of runs.values()) {
      const s: Stretch = {
        box: new Box3(
          new Vector3(-OUT, 0, Math.min(...run.map((p) => p.z - p.half))),
          new Vector3(OUT, 14, Math.max(...run.map((p) => p.z + p.half))),
        ),
        near: new BundleGroup(),
        far: new BundleGroup(),
        close: false,
        built: false,
      };
      const full: (() => void)[] = [];
      for (const name of ['five', 'hall', 'one']) {
        const own = run.filter((p) => p.name === name);
        if (!own.length) continue;
        const at = own.map(({ z }) => ({
          x: 0,
          z,
          turn: rng.chance(0.5) ? 0 : Math.PI,
          tint: rng.range(0.9, 1.1),
        }));
        for (const c of at) {
          const e = c.turn ? -1 : 1;
          for (const p of shapes.get(`${name} true`)!.posts) {
            this.posts.push({ x: p.x * e, z: c.z + p.z * e, r: p.r });
          }
        }
        const put = (q: { parts: [Bucket, BufferGeometry][]; n: number }, into: Group): void => {
          this.triangles += q.n * own.length;
          this.bin.push(...repeat(q.parts, at, far, into));
        };
        full.push(() => put(shapes.get(`${name} true`)!, s.near));
        put(shapes.get(`${name} false`)!, s.far);
      }
      const furnish = (): void => {
        s.near.clear();
        full.forEach((f) => f());
        s.built = true;
      };
      if (shown(s.box, this.near + HOLD)) furnish();
      else this.later.push(furnish);
      s.near.visible = false;
      this.group.add(s.near, s.far);
      this.stretches.push(s);
    }
    const p = new Kit();
    plaza(p, halos);
    const b = new BundleGroup();
    this.triangles += p.triangles;
    for (const [k, g] of geometries(p)) {
      const q = new Mesh(g, near[k]);
      q.frustumCulled = false;
      q.castShadow = q.receiveShadow = k !== 'lamp';
      b.add(q);
      this.bin.push(g);
    }
    this.group.add(b);
  }

  /** One lamp's length of canyon, centred on the lamp. Returns what stands on its pavements. */
  private piece(k: Kit, kind: Kind, full: boolean, seed: number): Post[] {
    const posts: Post[] = [];
    const rng = this.rng.fork(20 + seed);
    const mark = (x0: number, z0: number, x1: number, z1: number) =>
      k.flat('solid', x0, z0, x1, z1, 0.0, { surf: 'marking' });
    for (const s of [-1, 1]) {
      k.box('pavers', (s * (R + OUT)) / 2, -0.2, 0, OUT - R, 0.42, LAMP_GAP, {}, 'bns');
      k.box('kerb', s * (R + 0.2), -0.2, 0, 0.42, 0.45, LAMP_GAP, {}, 'bns');
      for (const l of [14.6, 26.2]) {
        for (const z of [-8, 3]) {
          if (kind !== 'crossing' || Math.abs(z + 2) > 9) {
            mark(s * l - 0.09, z, s * l + 0.09, z + 5);
          }
        }
      }
      const x = s * (R + 1.2);
      posts.push({ x, z: 0, r: 0.36 });
      if (full) standard(k, x, 0, true);
      else {
        k.box('greenSteel', x, 0.2, 0, 0.26, 6, 0.26);
        k.box('darkSteel', x, 6.2, 0, 2.1, 0.62, 0.55, { relief: 3 }, '', 'lamp');
      }
      const plant = (px: number, pz: number, h: number) => {
        posts.push({ x: px, z: pz, r: 0.3 });
        if (full) {
          k.box('darkSteel', px, 0.22, pz, 1.8, 0.06, 1.8);
          tree(k, px, 0.2, pz, h, rng);
        } else {
          k.box('timber', px, 0.2, pz, 0.3, h * 0.5, 0.3);
          bush(k, px, h * 0.66, pz, h * 0.36, rng, 7);
        }
      };
      if (kind === 'trees') {
        plant(s * (R + 2.6), 7, rng.range(6, 9));
        if (s > 0) plant(s * (R + 9), -5, rng.range(5, 7));
      }
      if (kind === 'stop' && s > 0) {
        shelter(k, R + 5, -3.5, full);
        for (let i = -3; i <= 3; i++) posts.push({ x: R + 5.95, z: -3.5 + i * 1.3, r: 0.6 });
      }
      if (kind === 'stop' && s < 0) {
        plant(s * (R + 2.6), 7, 7.5);
        kiosk(k, -R - 5.5, -4);
        posts.push({ x: -R - 5.5, z: -4, r: 1.45 });
      }
      if (kind === 'crossing') {
        for (let x2 = 4.2; x2 < R - 1; x2 += 1.3) mark(s * x2, -2, s * x2 + 0.62, 2);
        mark(s > 0 ? 4 : -R + 1, s * 4.4, s > 0 ? R - 1 : -4, s * 4.4 + 0.5);
        k.box('darkSteel', s * (R + 0.9), 0.2, 3.4, 0.16, 4.4, 0.16);
        k.box('darkSteel', s * (R + 0.9), 4.2, 3.4, 0.45, 1.2, 0.45);
      }
    }
    if (kind === 'hall') return posts;
    k.box('pavers', 0, -0.2, 0, 6.4, 0.42, LAMP_GAP, {}, 'bns');
    for (const s of [-1, 1]) k.box('kerb', s * 3.1, -0.2, 0, 0.34, 0.45, LAMP_GAP, {}, 'bns');
    if (kind === 'crossing') return posts;
    // clipped hedges in long stone troughs, with a tree at each end
    k.box('limestoneTrim', 0, 0.22, 0, 3, 0.6, 15, {});
    for (let i = 0; i < (full ? 9 : 4); i++) {
      bush(k, 0, 1.15, -6.4 + (i * 12.8) / (full ? 8 : 3), full ? 1.15 : 1.9, rng, full ? 6 : 4);
    }
    if (full) tree(k, 0, 0.7, 9.4, rng.range(7, 9), rng);
    else bush(k, 0, 5.4, 9.4, 2.7, rng, 7);
    return posts;
  }

  /** Everything here that comes and goes, and from where it is shown. */
  *recorded(): Generator<Recorded> {
    for (const { near, far, box, built } of this.stretches) {
      if (built) yield { host: near, groups: [near], box, reach: this.near + HOLD, round: 0 };
      yield { host: far, groups: [far], box, reach: Infinity, round: 0 };
    }
  }
  /** Draws every detailed stretch once, for the same reason as in the skyline. */
  warm = false;
  update(cam: Camera): void {
    this.view.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    this.frustum.setFromProjectionMatrix(this.view, cam.coordinateSystem, cam.reversedDepth);
    for (const s of this.stretches) {
      const d = s.box.distanceToPoint(cam.position);
      const seen = this.frustum.intersectsBox(s.box);
      s.close = s.built && d < (s.close ? this.near + HOLD : this.near);
      s.near.visible = (s.close && seen) || this.warm;
      s.far.visible = !s.close && seen;
    }
  }
  dispose(): void {
    this.bin.forEach((b) => b.dispose());
    this.group.removeFromParent();
  }
}
