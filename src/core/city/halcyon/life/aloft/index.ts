import { Group, type MeshStandardNodeMaterial, type Object3D, type Texture } from 'three/webgpu';
import type { Mats } from '../../city/block';
import type { Gaps } from '../../city/clearance';
import { TOWERS, type Spot } from '../../city/plan';
import type { GlowGrid } from '../../engine/glow';
import type { Rng } from '../../engine/rng';
import { Airships } from './airships';
import { Beams } from './beams';
import { Birds } from './birds';
import { Monorail } from './monorail';
/** Everything slow and large that crosses the city, and the birds. */
export class Aloft {
  readonly group = new Group();
  private rail: Monorail;
  private ships: Airships;
  private beams: Beams;
  private birds: Birds;
  constructor(
    near: Mats,
    towers: readonly Spot[],
    gap: Gaps,
    glow: GlowGrid,
    scans: Texture,
    rng: Rng,
    coat: MeshStandardNodeMaterial | null = null,
  ) {
    this.rail = new Monorail(near, glow, scans, coat);
    this.ships = new Airships(glow, scans, coat);
    this.birds = new Birds(rng);
    const tops = towers
      .map((t) => ({ x: t.x, z: t.z, y: TOWERS[t.kind]!.h * t.sy }))
      .filter((t) => t.y > 330 && Math.abs(t.x) < 1100 && t.z > -2300 && gap.flat(t.x, t.z) > 130);
    const pick = tops
      .filter((_, i) => i % Math.max(1, Math.floor(tops.length / 11)) === 0)
      .slice(0, 11);
    this.beams = new Beams(
      pick.map((t) => ({ ...t, phase: rng.next(), long: rng.range(900, 1300) })),
    );
    this.group.add(this.rail.group, this.ships.group, this.beams.mesh, this.birds.mesh);
  }
  /** Left out of the one capture of the city's shadow. */
  get moving(): readonly Object3D[] {
    return [...this.rail.moving, ...this.ships.moving, this.beams.mesh, this.birds.mesh];
  }
  update(t: number): void {
    this.rail.update(t);
    this.ships.update(t);
    this.beams.update();
  }
  dispose(): void {
    for (const p of [this.rail, this.ships, this.beams, this.birds]) p.dispose();
    this.group.removeFromParent();
  }
}
