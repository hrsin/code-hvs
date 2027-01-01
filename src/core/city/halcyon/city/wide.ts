import type { Standing } from './walls';
import {
  Box3,
  type BufferGeometry,
  BundleGroup,
  type Camera,
  Frustum,
  Group,
  Matrix4,
  Vector3,
} from 'three/webgpu';
import { type Bucket, Kit } from './kit';
import { geometries } from './kit-geometry';
import { type Copy, repeat } from './repeat';
import type { Recorded } from '../engine/prepare';
import type { Job, Shown } from './later';
import type { Mats } from './block';

/** Things spread over the whole map. Drawn in patches, so what lies behind the camera costs nothing. */
export abstract class Wide {
  /** Copies that stand in the way of anything that flies. */
  readonly standing: Standing[] = [];
  readonly group = new Group();
  triangles = 0;
  protected bin: { dispose(): void }[] = [];
  /** Patches that the page's route never comes near enough to show. */
  readonly later: Job[] = [];
  private patches: { box: Box3; group: BundleGroup; reach: number }[] = [];
  private view = new Matrix4();
  private frustum = new Frustum();
  /** Splits the copies of several shapes into square patches `size` metres wide. A patch farther off than `reach` is not drawn. */
  protected spread(
    shapes: readonly Kit[],
    at: readonly (Copy & { kind: number })[],
    m: Mats,
    size: number,
    tall: number,
    reach = Infinity,
    shown: Shown = () => true,
  ): [Bucket, BufferGeometry][][] {
    const built = shapes.map((k) => ({ parts: [...geometries(k)], n: k.triangles }));
    const cells = new Map<string, (Copy & { kind: number })[]>();
    for (const s of built) for (const [, g] of s.parts) this.bin.push(g);
    for (const c of at) {
      const key = `${Math.floor(c.x / size)} ${Math.floor(c.z / size)}`;
      const list = cells.get(key);
      if (list) list.push(c);
      else cells.set(key, [c]);
    }
    for (const list of cells.values()) {
      const box = new Box3();
      const group = new BundleGroup();
      for (const c of list) {
        box.expandByPoint(new Vector3(c.x - 60, 0, c.z - 60));
        box.expandByPoint(new Vector3(c.x + 60, tall, c.z + 60));
      }
      const lay = (): void => {
        group.clear();
        built.forEach((s, i) => {
          const own = list.filter((c) => c.kind === i);
          if (own.length) {
            this.triangles += s.n * own.length;
            this.bin.push(...repeat(s.parts, own, m, group));
          }
        });
        this.patch(box, group, reach);
      };
      if (shown(box, reach)) lay();
      else this.later.push(lay);
    }
    return built.map((s) => s.parts);
  }
  /** Shows a recorded group within `reach` metres of its box. */
  protected patch(box: Box3, group: BundleGroup, reach: number): void {
    this.patches.push({ box, group, reach });
    this.group.add(group);
  }
  /** Every patch, and from where it is shown. */
  *recorded(): Generator<Recorded> {
    for (const { group, box, reach } of this.patches) {
      yield { host: group, groups: [group], box, reach, round: 0 };
    }
  }
  update(cam: Camera): void {
    this.view.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    this.frustum.setFromProjectionMatrix(this.view, cam.coordinateSystem, cam.reversedDepth);
    for (const p of this.patches) {
      p.group.visible =
        p.box.distanceToPoint(cam.position) < p.reach && this.frustum.intersectsBox(p.box);
    }
  }
  dispose(): void {
    this.bin.forEach((b) => b.dispose());
    this.group.removeFromParent();
  }
}
