import { bronzeBlock, CORNER_SIGNS, cityLanes, plumes } from './corner';
import { type Bucket, Kit, type P3 } from './kit';
import { geometries } from './kit-geometry';
import {
  BundleGroup,
  type Camera,
  Group,
  type Material,
  Mesh,
  type MeshStandardNodeMaterial,
  type Object3D,
  type SpriteNodeMaterial,
  type Texture,
  Vector3,
} from 'three/webgpu';
import { Swarm } from '../life/swarm';
import { FLEET } from '../life/fleet';
import { coatMaterial } from '../life/fleet/coat';
import { People } from '../life/people';
import { Skyline } from './skyline';
import { planCity } from './skyline-plan';
import type { Made } from './skyline-ahead';
import { Avenue, FLOOR } from './avenue';
import type { Wide } from './wide';
import { Threads } from '../life/threads';
import { Steam } from '../life/steam';
import { Dressing } from '../life/street/dressing';
import { Aloft } from '../life/aloft';
import { Rain } from '../life/rain';
import { Wisps } from '../life/wisps';
import type { Emitter, GlowGrid } from '../engine/glow';
import { type Cap, TOWERS } from './plan';
import type { Gaps } from './clearance';
import type { Job, Shown } from './later';
import type { Recorded } from '../engine/prepare';
import type { Quality } from '../engine/quality';
import { Rng, SEED } from '../engine/rng';
import { dome, sunburst } from './designs';
import { SKINS } from './skins';
import type { Crowd, Post } from '../life/walks';
import { ground, street } from './street';
import { skyBridge } from './bridge';
import { halos } from '../life/halos';
import { Plots } from './plots';
import { Outskirts } from './outskirts';
import { Fringe } from './fringe';
import { River } from './river';
import { Metro } from './metro';
import { quayLamps } from './river-plan';
import { STATION_SIGNS } from '../life/aloft/monorail';
import { crowds } from '../life/crowds';
import { threads } from '../life/thread-plan';
import { Walls } from './walls';
import type { Design, Params } from './design-parts';

export type Mats = Record<Bucket, Material>;

const V = (x: number, y: number, z: number) => new Vector3(x, y, z);

/** Stage 2: one canyon corner built to the standard the whole city must copy, with a simple skyline behind it. */
export class Block {
  readonly group = new Group();
  readonly core = new BundleGroup();
  swarm!: Swarm;
  people!: People;
  skyline!: Skyline;
  avenue!: Avenue;
  wide!: Wide[];
  river!: River;
  private metro!: Metro;
  threads!: Threads;
  steam!: Steam;
  dressing!: Dressing;
  aloft!: Aloft;
  rain!: Rain;
  private then = 0;
  wisps!: Wisps;
  private bin: { dispose(): void }[] = [];
  /** The one paint of a phone's vehicles. */
  readonly coat: MeshStandardNodeMaterial | null = null;
  triangles = 0;
  emitters: Emitter[] = [];
  constructor(
    private near: Mats,
    private far: Mats,
    private glow: GlowGrid,
    private scans: Texture,
    private cap: Cap,
    private away: Gaps,
    private q: Quality,
    /** The skyline's plan and shapes, if a worker had them ready. */
    private made: Made | null = null,
    /** What the page's route shows. Where nothing else was planned (`Quality.route`) all of it is built at once. */
    private shown: Shown = () => true,
  ) {
    if (q.route) this.bin.push((this.coat = coatMaterial(glow, scans)));
  }
  /** Builds the city piece by piece. Each `true` is a chapter for the progress bar; the other stops only let the page answer. */
  *build(): Generator<true | void> {
    const { near, far, glow, scans, cap, away } = this;
    const rng = new Rng(SEED);
    this.group.add(this.core); // first in line: what stands nearest hides the skyline before it is shaded
    this.tower(
      near,
      sunburst,
      {
        w: 58,
        d: 58,
        h: 318,
        skin: SKINS.chrome,
        crown: 'bronze',
        steps: 5,
        mast: true,
        rng: rng.fork(1),
        lod: this.q.route ? 1 : 0,
      },
      86,
      76,
      0,
    );
    yield;
    this.tower(
      near,
      dome,
      {
        w: 50,
        d: 50,
        h: 262,
        skin: SKINS.graphite,
        crown: 'verdigris',
        steps: 2,
        mast: true,
        rng: rng.fork(2),
        lod: this.q.route ? 1 : 0,
      },
      82,
      182,
      0,
    );
    yield;
    const h = bronzeBlock(rng.fork(3));
    this.put(h, near);
    yield true;
    const s = new Kit();
    const glowAt: P3[] = [];
    const posts: Post[] = [];
    this.emitters.push(
      ...street(s, FLOOR[0], FLOOR[1], 420, rng.fork(4), glowAt, posts),
      ...skyBridge(s, -54, 56, 64, -14, 13, 17, glowAt),
    );
    skyBridge(s, -56, 56, 212, 392, 13, 20, glowAt);
    skyBridge(s, -56, 56, 104, -298, 12, 15, glowAt);
    skyBridge(s, -56, 56, 42, -512, 12, 14, glowAt);
    skyBridge(s, -56, 56, 150, -725, 14, 18, glowAt);
    this.put(s, near);
    yield true;
    this.skyline = new Skyline(
      far,
      this.made?.plan ?? planCity(cap, this.q.plain),
      away,
      this.q,
      this.made?.shapes,
      this.shown,
    );
    this.made = null;
    yield;
    yield* this.skyline.raise();
    yield true;
    this.avenue = new Avenue(
      far,
      near,
      rng.fork(11),
      this.skyline.lows.filter((l) => l.x === 0).map((l) => l.z),
      glowAt,
      this.q.near,
      this.shown,
    );
    yield true;
    glowAt.push(...quayLamps(this.q.route ? 0 : undefined));
    const h2 = halos(glowAt, [0.5, 0.3, 0.13], 5);
    this.group.add(h2);
    this.bin.push(h2.material as SpriteNodeMaterial);
    this.group.add(this.skyline.group, this.avenue.group);
    yield true;
    const plots = new Plots(
      far,
      rng.fork(12),
      this.skyline.towers,
      this.skyline.open,
      this.q.route ? away : null,
      this.shown,
    );
    yield true;
    yield true;
    const rest = new Outskirts(far, rng.fork(13), this.skyline.towers, cap);
    yield true;
    const fringe = new Fringe(
      far,
      rng.fork(22),
      [...this.skyline.towers, ...this.skyline.lows, ...this.skyline.open],
      rest.taken,
    );
    yield true;
    this.river = new River(near, far, rng.fork(23), this.shown, this.q.route);
    yield true;
    this.metro = new Metro(near, far, this.shown, this.q.route);
    yield true;
    this.wide = [plots, rest, fringe, this.river, this.metro];
    for (const w of this.wide) this.group.add(w.group);
    const base = new Kit();
    const last = new BundleGroup();
    ground(base);
    for (const [b, g] of geometries(base)) {
      const q = new Mesh(g, near[b]);
      q.receiveShadow = true;
      q.frustumCulled = false;
      last.add(q);
      this.bin.push(g);
    }
    this.group.add(last);
    this.triangles +=
      this.skyline.triangles + this.avenue.triangles + plots.triangles + rest.triangles;
    yield true;
    const dress = new Dressing();
    yield* dress.build(
      near,
      [...CORNER_SIGNS, ...STATION_SIGNS],
      this.skyline,
      away,
      rng.fork(16),
      this.q.signs,
    );
    this.dressing = dress;
    this.group.add(dress.group);
    this.emitters.push(...dress.emitters);
    this.bin.push(dress);
    for (const x of [-26, 26]) {
      for (let z = -400; z < 400; z += 34) {
        this.emitters.push({ p: [x, 1.5, z], c: [1, 0.46, 0.16], power: 60, r: 9 });
      }
    }
    yield true;
    this.swarm = new Swarm(
      cityLanes().map((l) => ({ ...l, count: Math.ceil(l.count * this.q.cars) })),
      glow,
      scans,
      31,
      FLEET.slice(0, this.q.models),
      this.coat,
    );
    yield true;
    const out = crowds(rng.fork(15), this.skyline.towers, this.skyline.feet(), away.flat, [
      ...posts,
      ...this.avenue.posts,
    ]);
    // a crowd is drawn up to its reach: one farther from the route than that is never seen
    const met = (c: Crowd): boolean =>
      [...c.standing, ...c.loops.map((l) => ({ x: (l.x0 + l.x1) / 2, z: (l.z0 + l.z1) / 2 }))].some(
        (p) => away.flat(p.x, p.z) < c.reach + 80,
      );
    this.people = new People(
      this.q.route ? out.filter(met) : out,
      glow,
      8,
      this.q.route,
      this.shown,
    );
    yield true;
    this.aloft = new Aloft(this.skyline.towers, away, glow, scans, rng.fork(17), this.coat);
    this.group.add(this.aloft.group);
    this.rain = new Rain(rng.fork(18));
    this.group.add(this.rain.mesh);
    yield true;
    const lanes = rng.fork(9);
    this.threads = new Threads(threads(lanes), lanes, glow, scans, this.q.models, this.q.route);
    this.group.add(this.threads.mesh, this.threads.lamps);
    const pick = rng.fork(10);
    const vents = plumes(pick, this.skyline.lows);
    yield true;
    this.steam = new Steam(vents, scans, glow, pick);
    this.group.add(this.steam.sprite);
    // the tallest towers, and the one that carries the Herald, wear a little cloud
    const tops = this.skyline.towers
      .map((s) => ({ x: s.x, z: s.z, top: TOWERS[s.kind]!.h * s.sy * 1.1 }))
      .filter((p) => p.top > 505 && Math.abs(p.x) < 1500);
    this.wisps = new Wisps(
      [...tops, { x: 0, z: -1500, top: 640 }, { x: 0, z: -1500, top: 660 }],
      rng.fork(14),
    );
    this.group.add(this.wisps.sprite);
    this.group.add(this.people.group, this.swarm.mesh, this.swarm.heads, this.swarm.tails);
    yield;
    yield* glow.bake(V(-120, -4, -160), V(160, 190, 260), this.emitters);
  }
  /** What is still to be built: all that only free flight shows. */
  later(): Job[] {
    return [this.skyline, this.avenue, ...this.wide].flatMap((p) => p.later.splice(0));
  }
  /** What a flying car or camera may not enter. */
  walls(more: readonly Object3D[]): Walls {
    return new Walls(
      [...this.skyline.standing(), ...this.wide.flatMap((w) => w.standing)],
      [this.core, this.avenue.group, ...this.metro.ways, this.dressing.group, ...more],
      new Set([this.near.lamp, this.near.leaf]),
    );
  }
  /** Everything that is recorded once and comes and goes as the camera moves. */
  *recorded(): Generator<Recorded> {
    yield* this.skyline.recorded();
    yield* this.avenue.recorded();
    for (const w of this.wide) yield* w.recorded();
  }
  private tower(m: Mats, f: Design, p: Params, x: number, z: number, turn: number): void {
    const k = new Kit();
    k.at(x, 0, z, turn);
    f(k, p);
    this.put(k, m);
  }
  private put(k: Kit, m: Mats): void {
    this.triangles += k.triangles;
    for (const [b, g] of geometries(k)) {
      const q = new Mesh(g, m[b]);
      q.castShadow = b !== 'lamp';
      q.receiveShadow = b !== 'lamp';
      q.frustumCulled = false;
      this.core.add(q);
      this.bin.push(g);
    }
  }
  update(t: number, cam: Camera): void {
    this.skyline.update(cam);
    this.avenue.update(cam);
    for (const w of this.wide) w.update(cam);
    this.swarm.update(t, cam.position);
    this.people.update(cam);
    this.aloft.update(t);
    this.rain.update(cam.position, t - this.then);
    this.then = t;
  }
  dispose(): void {
    this.bin.forEach((b) => b.dispose());
    this.skyline.dispose();
    this.avenue.dispose();
    this.wide.forEach((w) => w.dispose());
    this.threads.dispose();
    this.steam.dispose();
    this.wisps.dispose();
    this.swarm.dispose();
    this.people.dispose();
    this.aloft.dispose();
    this.rain.dispose();
    this.glow.dispose();
    this.group.removeFromParent();
  }
}
