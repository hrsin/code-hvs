import { type MoodName, MOODS } from './engine/moods';
import type { Quality } from './engine/quality';
import { loadScans } from './engine/textures';
import {
  type BundleGroup,
  type Object3D,
  PerspectiveCamera,
  Raycaster,
  Scene,
  Vector2,
  Vector3,
  WebGPURenderer,
} from 'three/webgpu';
import { DECK, Landmarks, ROOM } from './city/landmarks';
import { HALL } from './city/metro-plan';
import { Gates } from './life/gates';
import { Edge } from './life/edge';
import { Finds } from './life/finds';
import type { Walls } from './city/walls';
import { Block, type Mats } from './city/block';
import { Lettering } from './life/herald/lettering';
import { Vehicle } from './life/vehicle';
import { Sun } from './engine/light';
import { Sky } from './engine/sky';
import type { Backdrop } from './city/backdrop';
import { SunMap } from './engine/sunmap';
import { Post } from './engine/post';
import { GlowGrid } from './engine/glow';
import { reliefTexture } from './city/reliefs';
import { MoodBlend } from './engine/blend';
import { Hologram } from './life/herald/hologram';
import { Picker } from './engine/picker';
import { applyMood, U } from './engine/air';
import { type Share, shares } from './engine/shares';
import { files } from './engine/files';
import { bundlesOf } from './engine/bundles';
import { caughtUp } from './engine/pace';
import { Preparer, type Recorded, type Way } from './engine/prepare';

export interface WorldOptions {
  mood: MoodName;
  scale: number;
  gi: string | null;
  webgl: boolean;
  blur: boolean;
  debug: string | null;
  bundles: boolean;
  quality: Quality;
  /** Lets the page answer between two pieces of work. */
  pause(): Promise<void>;
  progress(share: number, stage: string): void;
}

export type Scans = Awaited<ReturnType<typeof loadScans>>;

const LAMPS: readonly { at: Vector3; reach: number; power: number; from?: number }[] = [
  { at: new Vector3(DECK.at[0], DECK.at[1] + 6.4, DECK.at[2]), reach: 25, power: 1.6 },
  { at: new Vector3(-308.9, ROOM.floor + 3.3, -246.2), reach: 10.5, power: 2.7 },
  { at: new Vector3(48, 236, 652), reach: 62, power: 0.9 },
  // the great lamp of the grand station, which shines out through its portals and is seen from far down the avenue
  { at: new Vector3(0, 64, HALL.z), reach: 84, power: 1.9, from: 900 },
];
/** Metres from which a lamp is lit, unless it says so itself. */
const LIT = 200;

/** Sharp on a dense screen, but never more pixels than the tier can carry. */
export const pixelRatio = (q: Quality): number =>
  Math.min(
    devicePixelRatio || 1,
    Math.max(0.5, Math.sqrt((q.pixels * 1e6) / Math.max(1, innerWidth * innerHeight))),
  );

/** Everything on the canvas: renderer, city, sky and life. It knows nothing about scrolling or text. */
export class World {
  readonly marks: Record<string, number> = {};
  /** Ways back to the page, open only in free flight. */
  readonly gates = new Gates();
  /** The limit of the flying area. */
  readonly edge = new Edge();
  finds!: Finds;
  /** Stops the clock of the city, though not a change of mood: for photographs. */
  hold = false;
  /** Everything a flying car or camera must stay out of. */
  walls(): Walls {
    return this.block.walls(this.marksOf.group.children);
  }
  /** Which word circles the Herald: the number of the section, or -1 for none. */
  word = 0;
  still = false;
  time = 0;
  private beat = 0;
  private lens = 0;
  /** Use `createWorld` (world-create.ts). */
  constructor(
    readonly r: WebGPURenderer,
    readonly scene: Scene,
    readonly cam: PerspectiveCamera,
    readonly block: Block,
    readonly marksOf: Landmarks,
    readonly words: Lettering,
    readonly cars: Vehicle[],
    readonly sun: Sun,
    readonly sky: Sky,
    readonly backdrop: Backdrop,
    readonly sunMap: SunMap,
    readonly post: Post,
    readonly glow: GlowGrid,
    readonly shared: {
      scans: Awaited<ReturnType<typeof loadScans>>;
      reliefs: ReturnType<typeof reliefTexture>;
      glow: GlowGrid;
    },
    readonly mood: MoodBlend,
    readonly near: Mats,
    readonly herald: Hologram,
    readonly quality: Quality,
    readonly picker: Picker,
    private bundles: boolean,
  ) {}

  /** Records what is about to come into view; null where nothing is recorded, or where the tier has little to record. */
  ahead: Preparer | null = null;
  /** Begins to prepare the city along the camera's way. Call once every shader is built. */
  lookAhead(way: Way): void {
    if (!this.modern || !this.bundles || this.quality.route) return;
    this.ahead = new Preparer(this.r, way, this.cam);
    this.ahead.watch(this.recorded());
  }
  /** More of the city has been built. */
  grown(): void {
    this.ahead?.watch(this.recorded());
  }
  private recorded(): Recorded[] {
    return [...this.block.recorded(), ...this.marksOf.recorded()];
  }

  private waiting: (() => void)[] = [];
  /** Resolves once another frame has been drawn. */
  drawn(): Promise<void> {
    return new Promise((f) => this.waiting.push(f));
  }
  /** Moves the clock and draws. `pose` places the camera and the lead vehicles for the new moment. */
  frame(dt: number, pose: (time: number, dt: number) => void): void {
    const real = dt;
    if (this.hold) dt = 0;
    U.before.value = this.time;
    this.time += dt;
    U.time.value = this.time;
    this.sun.beat(this.beat++);
    pose(this.time, real);
    this.cam.updateMatrixWorld();
    this.blend(real); // the shadow cascades follow the lens as well as the camera
    this.nearLamp();
    this.rerecord();
    if (Math.abs(this.cam.fov - this.lens) > 0.4) {
      this.lens = this.cam.fov;
      this.sun.resize(this.cam);
    }
    this.block.update(this.time, this.cam);
    this.marksOf.update(this.time, this.cam);
    this.words.update(this.time, dt, this.cam.position, this.word, this.still);
    this.ahead?.before();
    this.post.render(this.time);
    this.ahead?.after();
    this.waiting.splice(0).forEach((f) => f());
    if (this.shoot && --this.shoot.left <= 0) {
      const { take } = this.shoot;
      this.shoot = null;
      take();
    }
  }
  /** Changes the time of day, over about 2.5 seconds or at once. */
  setMood(name: MoodName, instant = false): void {
    if (name === this.mood.name) return;
    this.sky.begin(MOODS[name], instant);
    this.mood.start(name, instant);
    if (instant) {
      this.wear();
      this.moveSun();
    }
  }
  private blend(dt: number): void {
    if (!this.mood.moving) return;
    if (this.sky.step()) this.sky.step();
    const moved = this.mood.step(dt);
    this.wear();
    if (moved) this.moveSun();
    // reflections every fourth frame are enough: they are blurred, and change by a hundredth at a time
    if (this.sky.painted) this.sky.show(this.mood.share, this.mood.moving && this.beat % 4 !== 0);
  }
  /** How strongly the Herald is pointed at, 0 to 1. */
  point(k: number): void {
    if (Math.abs(k - this.pointed) < 1e-3) return;
    this.pointed = k;
    this.herald.strength.value = this.mood.now.herald[0] * (1 + k * 0.6);
  }
  private pointed = 0;
  private wear(): void {
    const m = this.mood.now;
    applyMood(m);
    if (this.rain !== null) {
      U.rain.value = this.rain;
      U.wet.value = Math.max(m.wet, this.rain * 0.55);
    }
    this.sun.set(m);
    this.scene.environmentIntensity = m.sky;
    this.post.exposure.value = m.exposure;
    this.herald.strength.value = m.herald[0] * (1 + this.pointed * 0.6);
    this.herald.body.value = m.herald[1];
  }
  private moveSun(): void {
    this.sunMap.refresh();
    this.sun.moved();
  }
  /** Metres to the nearest thing that moves or was placed by hand, along a line from the camera: the cars and the glass panels, which are no walls. */
  thingAt(x: number, y: number): number {
    this.ray.setFromCamera(new Vector2(x, y), this.cam);
    const d = this.marksOf.deck;
    return (
      this.ray
        .intersectObjects(
          [
            d.car.group,
            ...d.panels.list,
            ...this.cars.filter((c) => c.group.visible).map((c) => c.group),
          ],
          true,
        )
        .find((h) => (h.object as { isSprite?: boolean }).isSprite !== true)?.distance ?? Infinity
    );
  }
  private ray = new Raycaster();
  /** Rain wherever the camera is, for photographs; null gives the weather back to the mood. */
  setRain(v: number | null): void {
    this.rain = v;
    this.block.rain.everywhere = v !== null;
    if (v === null) this.wear();
    else {
      U.rain.value = v;
      U.wet.value = Math.max(this.mood.now.wet, v * 0.55);
    }
  }
  private rain: number | null = null;
  /**
   * One finished picture at full sharpness: the clock stands, the lens is drawn at every pixel, and forty frames are laid over one another.
   * The ordinary loop draws them, one to a tick, because the blending counts ticks; the last is copied before the browser takes it away.
   */
  picture(): Promise<Blob> {
    if (this.shoot) return Promise.reject(new Error('A picture is being taken'));
    const was = this.hold;
    this.hold = true;
    this.post.setScale(1);
    return new Promise<Blob>((ok, no) => {
      this.shoot = {
        left: 44,
        take: () => {
          this.r.domElement.toBlob((b) => {
            if (b) ok(b);
            else no(new Error('The picture could not be saved'));
          }, 'image/png');
          this.post.setScale(this.scale * this.share);
          this.hold = was;
        },
      };
    });
  }
  private shoot: { left: number; take(): void } | null = null;
  /** Only one stop's lamp is ever in reach, so the shaders carry one and it moves to wherever the camera is. */
  private nearLamp(): void {
    const c = this.cam.position;
    const lamp = LAMPS.find((l) => c.distanceTo(l.at) < (l.from ?? LIT));
    if (!lamp) {
      U.lampGlow.value.setRGB(0, 0, 0);
      return;
    }
    U.lampAt.value.copy(lamp.at);
    U.lampReach.value = lamp.reach;
    // one seen from afar comes up slowly, so that nobody sees it lit
    const near = lamp.from ? Math.min(1, (lamp.from - c.distanceTo(lamp.at)) / 200) : 1;
    U.lampGlow.value.setRGB(1, 0.6, 0.3).multiplyScalar(lamp.power * near * this.mood.now.indoor);
  }
  /** Draws only a share of the traffic, the crowds and the rain. */
  thin(traffic: number, people: number, rain: number): void {
    this.block.threads.thin(traffic);
    this.block.people.thin(people);
    this.block.rain.thin(rain);
  }
  /** The tier's own share of the resolution. */
  scale = 0.67;
  private share = 1;
  /** Share of the tier's own resolution, for the governor. */
  setShare(s: number): void {
    this.share = s;
    this.post.setScale(this.scale * s);
  }
  resize(): void {
    this.r.setPixelRatio(pixelRatio(this.quality));
    this.r.setSize(innerWidth, innerHeight, false);
    this.cam.aspect = innerWidth / innerHeight;
    this.cam.updateProjectionMatrix();
    this.sun.resize(this.cam);
    this.ahead?.survey();
  }
  /** Whether shaders really are built side by side. WebGL 2 leaves most of the work to the first drawing of each. */
  get modern(): boolean {
    return (this.r.backend as { isWebGPUBackend?: boolean }).isWebGPUBackend === true;
  }
  /** Hidden loading frames, each with a small share of the city (engine/shares.ts). */
  parts(frame: () => void, even?: number): Generator<Share> {
    const { group, core } = this.block;
    return shares(
      frame,
      this.scene,
      [group, this.marksOf.group],
      core,
      even,
      this.quality.route ? 5 : 1,
    );
  }
  /** Draws, for one hidden frame, what the page's route will need. */
  warm(on: boolean): void {
    this.block.skyline.warm = on ? new Vector3(-10, 352, 1180) : null;
    this.block.avenue.warm = on;
    this.block.swarm.warm(on);
    this.block.people.warm = this.block.rain.warm = on;
    this.finds.warm(on);
    this.marksOf.warm = this.marksOf.tree.skills.warm = this.marksOf.ledger.board.warm = on;
    this.marksOf.deck.panels.warm = on;
    // and whatever stands outside the frame, such as the comet, which would otherwise build its eleven materials the moment it flies in
    if (on) {
      this.scene.traverse((o) => {
        if (o.frustumCulled) {
          o.frustumCulled = false;
          this.culled.push(o);
        }
      });
    } else for (const o of this.culled.splice(0)) o.frustumCulled = true;
  }
  private culled: Object3D[] = [];
  /** The scans now in use, until the sharper set has come. */
  lensOf: { node: { value: unknown }; now: Scans } | null = null;
  private stale: BundleGroup[] = [];
  private old: Scans | null = null;
  /** Swaps the surface scans for the full-size set. The first picture uses a quarter of the data; nobody can tell while it is moving. */
  async sharpen(): Promise<void> {
    const l = this.lensOf;
    if (!l || this.old || !this.quality.sharp) return;
    const next = await loadScans(this.r, this.quality.sharp, `${files.base}tex/`);
    this.old = l.now;
    l.node.value = l.now = next;
    this.stale = bundlesOf(this.scene);
    if (this.ahead) this.ahead.renew(this.stale.splice(0));
  }
  private rerecord(): void {
    if (!this.old) return;
    for (const b of this.stale.splice(0, 3)) b.needsUpdate = true;
    if (!this.stale.length && !this.ahead?.renewing) {
      const done = this.old;
      this.old = null;
      this.lensOf = null;
      setTimeout(() => done.dispose(), 2000);
    }
  }
  /** Resolves once the graphics card has drawn what it was asked for so far. */
  settled(): Promise<void> {
    return caughtUp(this.r);
  }
  /** Gives everything back to the graphics card. */
  dispose(): void {
    void this.r.setAnimationLoop(null);
    this.cars.forEach((c) => c.dispose());
    this.gates.dispose();
    this.edge.dispose();
    this.finds.dispose();
    this.words.dispose();
    this.herald.dispose();
    this.marksOf.dispose();
    this.block.dispose();
    this.sky.dispose();
    this.backdrop.dispose();
    this.sunMap.dispose();
    this.sun.dispose();
    this.post.dispose();
    this.lensOf?.now.dispose();
    this.old?.dispose();
    this.scene.clear();
    void this.r.dispose();
  }
}
