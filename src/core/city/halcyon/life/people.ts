import {
  Box3,
  type Camera,
  Frustum,
  Group,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Matrix4,
  Mesh,
  MeshStandardNodeMaterial,
  Vector3,
} from 'three/webgpu';
import type { Shown } from '../city/later';
import { figure } from './figure';
import { type Crowd, fits } from './walks';
import type { GlowGrid } from '../engine/glow';
import { Rng } from '../engine/rng';
import { COATS, HAS, LEGS, OVERALLS, SKINS } from './wardrobe';
import { peopleMaterial } from './people-material';

interface Area {
  box: Box3;
  near: Mesh;
  far: Mesh;
  reach: number;
  /** Whether the page's route ever shows it. */
  shown: boolean;
}

/** Metres at which a crowd changes to its light figures. */
const NEAR = 60;

/**
 * Crowds with their own height, build, clothes, pace and gait. Every walker is placed and jointed on the graphics card from the way they walk (walks.ts),
 * so a thousand cost the processor nothing. Crowds come in areas, and an area far away is not drawn at all.
 */
export class People {
  readonly group = new Group();
  count = 0;
  private areas: Area[] = [];
  private bin: { dispose(): void }[] = [];
  private mats: MeshStandardNodeMaterial[];
  private shapes = [figure(true), figure(false)];
  /** Kept for the checks. */
  constructor(
    readonly crowds: readonly Crowd[],
    private glow: GlowGrid,
    seed: number,
    plain = false,
    private shown: Shown = () => true,
  ) {
    this.mats = [
      peopleMaterial(this.glow, this.bin, true),
      peopleMaterial(this.glow, this.bin, false),
    ];
    if (plain) this.mats[0] = this.mats[1]!; // on a phone the plain cloth does for those close by too
    const r = new Rng(seed);
    for (const c of crowds) this.area(c, r);
  }

  private area({ loops, standing, reach }: Crowd, r: Rng): void {
    const A: number[] = [];
    const B: number[] = [];
    const C: number[] = [];
    const D: number[] = [];
    const E: number[] = [];
    const box = new Box3();
    const p = new Vector3();
    /** `last` is the way a stander faces, or how far a walker strays to one side: 0 to 1. */
    const dress = (overalls: boolean, last: number): void => {
      const skirt = !overalls && r.chance(0.4);
      const hat = r.chance(overalls ? 0.25 : 0.36);
      const wear =
        (skirt ? HAS.skirt : 0) +
        (hat ? HAS.hat : 0) +
        (!overalls && r.chance(0.3) ? HAS.bag : 0) +
        (!overalls && r.chance(0.62) ? HAS.brolly : 0) +
        (r.chance(skirt ? 0.8 : 0.12) ? HAS.bob : 0) +
        (overalls ? HAS.overalls : 0);
      const coat = r.pick(overalls ? OVERALLS : COATS);
      C.push(...coat, r.next() * 6.28);
      D.push(...(overalls ? coat : r.pick(LEGS)), wear);
      E.push(...r.pick(SKINS), r.range(0.88, 1.08) + 10 * Math.floor(last * 62.99));
    };
    loops.forEach((l, i) => {
      box.expandByPoint(p.set(Math.min(l.x0, l.x1) - l.r - 1, l.y, Math.min(l.z0, l.z1) - l.r - 1));
      box.expandByPoint(
        p.set(Math.max(l.x0, l.x1) + l.r + 1, l.y + 2, Math.max(l.z0, l.z1) + l.r + 1),
      );
      // one pace to a way, and neighbouring ways turn against each other or differ in pace
      const n = fits(l);
      const pace = r.range(1, 1.55) * (i % 2 ? -1 : 1);
      for (let k = 0; k < n; k++) {
        A.push(l.x0, l.z0, l.x1, l.z1);
        B.push(l.y, (k + r.range(-0.3, 0.3)) / n + 1, pace, l.r);
        dress(false, r.next());
      }
    });
    for (const s of standing) {
      box.expandByPoint(p.set(s.x - 1, s.y, s.z - 1));
      box.expandByPoint(p.set(s.x + 1, s.y + 2, s.z + 1));
      A.push(s.x, s.z, s.x, s.z + 0.01);
      B.push(s.y, 0, 0, 0);
      dress(!!s.overalls, (((s.face / 6.2832) % 1) + 1) % 1);
    }
    // in random order, so that drawing fewer thins every way alike
    const n = B.length / 4;
    const order = Array.from({ length: n }, (_, i) => i);
    for (let i = n - 1; i > 0; i--) {
      const j = r.int(0, i);
      [order[i], order[j]] = [order[j]!, order[i]!];
    }
    for (const a of [A, B, C, D, E]) {
      const old = a.slice();
      order.forEach((from, to) => {
        for (let q = 0; q < 4; q++) a[to * 4 + q] = old[from * 4 + q]!;
      });
    }
    const make = (lod: number): Mesh => {
      const g = new InstancedBufferGeometry();
      const src = this.shapes[lod]!;
      g.setIndex(src.index);
      for (const [k, a] of Object.entries(src.attributes)) g.setAttribute(k, a);
      g.instanceCount = n;
      for (const [k, a] of [
        ['aWalk', A],
        ['aWay', B],
        ['aCoat', C],
        ['aLegs', D],
        ['aSkin', E],
      ] as const) {
        g.setAttribute(k, new InstancedBufferAttribute(new Float32Array(a), 4));
      }
      const m = new Mesh(g, this.mats[lod]);
      m.frustumCulled = false;
      m.castShadow = lod === 0;
      m.receiveShadow = true;
      this.group.add(m);
      this.bin.push(g);
      return m;
    };
    this.count += n;
    this.areas.push({ box, near: make(0), far: make(1), reach, shown: this.shown(box, reach) });
  }
  /** Draws only a share of every crowd, for slower machines. */
  thin(share: number): void {
    for (const a of this.areas) {
      for (const m of [a.near, a.far]) {
        (m.geometry as InstancedBufferGeometry).instanceCount = Math.ceil(
          m.geometry.attributes.aWay!.count * share,
        );
      }
    }
  }
  /** The figures that only free flight shows. */
  get beyond(): Mesh[] {
    return this.areas.flatMap((a) => (a.shown ? [] : [a.near, a.far]));
  }
  /** Shows all that the page's route does for one hidden frame, so the shaders are ready. */
  warm = false;
  private view = new Matrix4();
  private frustum = new Frustum();
  update(cam: Camera): void {
    this.view.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    this.frustum.setFromProjectionMatrix(this.view, cam.coordinateSystem, cam.reversedDepth);
    for (const a of this.areas) {
      const d = a.box.distanceToPoint(cam.position);
      const warm = this.warm && a.shown;
      a.near.visible = d < NEAR || warm;
      a.far.visible = (d >= NEAR && d < a.reach && this.frustum.intersectsBox(a.box)) || warm;
    }
  }
  dispose(): void {
    this.bin.forEach((b) => b.dispose());
    this.shapes.forEach((g) => g.dispose());
    this.group.removeFromParent();
  }
}
