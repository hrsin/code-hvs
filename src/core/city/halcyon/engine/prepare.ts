import {
  type Box3,
  type BundleGroup,
  Frustum,
  Matrix4,
  type Object3D,
  type PerspectiveCamera,
  Vector3,
  type WebGPURenderer,
} from 'three/webgpu';
import { Budget, type Course, soonest, type Span, Spans, startsOf } from './ahead';
import { Quiet } from './quiet';

/** A part of the city that is recorded once and replayed, and shown only from some places. */
export interface Recorded {
  /** What is shown and hidden. */
  host: Object3D;
  groups: readonly BundleGroup[];
  box: Box3;
  /** Metres from which it may be shown. */
  reach: number;
  /** Metres within which it is shown even behind the camera, for its shadow. */
  round: number;
}

/** The camera's paths on one line of seconds (ahead.ts). */
export interface Way {
  from: number;
  to: number;
  /** Where the approach to each stop begins after a cut. */
  landings: readonly number[];
  /** Puts a camera where the visitor's will be. */
  at(second: number, cam: PerspectiveCamera): void;
}

/** Most meshes recorded in one frame, and most milliseconds. In the dark moment of a cut nobody sees a frame come late. */
const MESHES = 24;
const MS = 2.5;
const DARK = 3;
/** Parts under way at once. The far shadows are drawn every fourth frame, so each takes several frames. */
const MANY = 12;
/** Frames in which every shadow cascade has had its turn (Sun.beat). */
const TURN = 4;
/** While old recordings are replaced: meshes a frame among what is in the picture, which each pass records at once. */
const SHOWN = 8;
/** Seconds between two looks along the way, and how much wider than the lens they are: the hand sways and the window changes. */
const STEP = 0.2;
const WIDER = 1.25;
const MARGIN = 20;
/** Milliseconds of a frame given to looking along the way. */
const LOOK = 3;
/** Frames ahead of a free camera, and metres beyond the reach of a part at which it is still worth recording. */
const LEAD = 90;
const ROOM = 250;
/** How many frames an order is kept. */
const KEEP = 10;

interface State {
  /** Versions of its groups when they were recorded for every pass; -1 before. */
  version: number;
  /** Frames in a row in which no pass had to record it, and the last of them. */
  calm: number;
  last: number;
}

const versions = (p: Recorded): number =>
  p.groups.reduce((n, g) => n + (g as unknown as { version: number }).version, 0);

/**
 * Records the parts of the city a few to a frame before they come into view (ADR-123). Recorded on arrival, one block
 * could mean 250 meshes and 330 buffers in a single frame.
 */
export class Preparer {
  /** What the camera on the page's route is doing. */
  course: Course | null = null;
  /** The camera is off its route: what it will see is guessed from how it moves. */
  loose = false;
  private was = new Vector3();
  private quiet: Quiet;
  private budget = new Budget();
  private parts: Recorded[] = [];
  private state: State[] = [];
  private spans: readonly Span[] = [];
  private look: Generator<void> | null = null;
  /** Recordings to be replaced, though they can still be drawn: groups that never come and go, and parts. */
  private oldGroups: BundleGroup[] = [];
  private oldParts = new Set<number>();
  private queue: number[] = [];
  private age = 0;
  private known = '';
  private now: number[] = [];
  private frame = 0;
  constructor(
    r: WebGPURenderer,
    private way: Way,
    /** The visitor's own camera. */
    private lens: PerspectiveCamera,
  ) {
    this.quiet = new Quiet(r, this.budget);
  }

  /** The parts there are now. Those known already keep what was recorded of them. */
  watch(parts: readonly Recorded[]): void {
    const old = new Map(this.parts.map((p, i) => [p.host, this.state[i]!]));
    const stale = new Set([...this.oldParts].map((i) => this.parts[i]!.host));
    this.parts = [...parts];
    this.state = parts.map((p) => old.get(p.host) ?? { version: -1, calm: 0, last: -1 });
    this.oldParts = new Set([...parts.keys()].filter((i) => stale.has(parts[i]!.host)));
    this.queue = [];
    this.spans = [];
    this.survey();
  }
  /** Looks along the whole way again, some of it in each of the next frames: for a window of another shape. */
  survey(): void {
    this.look = this.along(this.lens.clone());
  }
  private *along(cam: PerspectiveCamera): Generator<void> {
    const { way, parts } = this;
    const spans = new Spans(STEP);
    const view = new Matrix4();
    const frustum = new Frustum();
    for (let s = way.from; s < way.to + STEP; s += STEP) {
      way.at(Math.min(s, way.to), cam);
      cam.zoom = 1 / WIDER;
      cam.updateProjectionMatrix();
      cam.updateMatrixWorld();
      view.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
      frustum.setFromProjectionMatrix(view, cam.coordinateSystem, cam.reversedDepth);
      const seen: number[] = [];
      parts.forEach((p, i) => {
        const d = p.box.distanceToPoint(cam.position) - MARGIN;
        if (d < p.reach && (d < p.round || frustum.intersectsBox(p.box))) seen.push(i);
      });
      spans.add(s, seen);
      yield;
    }
    this.spans = spans.list;
    this.queue = [];
  }

  /**
   * Has every recording made again, because something they all share has changed. Until its turn comes a part is drawn as
   * it was, so what the old recordings use must be kept until `renewing` is false.
   */
  renew(groups: readonly BundleGroup[]): void {
    const own = new Set(this.parts.flatMap((p) => p.groups));
    this.oldGroups = groups.filter((g) => !own.has(g));
    this.oldParts = new Set(this.parts.keys());
  }
  get renewing(): boolean {
    return this.oldGroups.length > 0 || this.oldParts.size > 0;
  }
  private freshen(): void {
    const { oldGroups, oldParts, parts } = this;
    let room = SHOWN;
    const again = (g: BundleGroup): void => {
      g.needsUpdate = true;
      room -= g.children.length;
    };
    const way = new Set(this.spans.map((s) => s.item));
    for (const i of oldParts) {
      const p = parts[i]!;
      if (p.host.visible) {
        if (room <= 0) continue;
        p.groups.forEach(again);
      } else if (!this.ready(i) || !way.has(i)) {
        // not recorded yet, or nowhere near: it costs nothing until it is needed
        for (const g of p.groups) g.needsUpdate = true;
      } else continue;
      oldParts.delete(i);
    }
    while (room > 0 && oldGroups.length) again(oldGroups.pop()!);
    // the rest from the far end of the way, so that none is half done when it comes into view
    if (this.now.length || !oldParts.size) return;
    const next = this.course
      ? soonest(this.spans, startsOf(this.course, this.way.landings), (i) => !oldParts.has(i))
      : [...oldParts];
    for (const i of next.length ? next.slice(-MANY) : oldParts) {
      for (const g of parts[i]!.groups) g.needsUpdate = true;
      oldParts.delete(i);
    }
    this.age = 0;
  }

  private ready(i: number): boolean {
    return this.state[i]!.version === versions(this.parts[i]!);
  }
  /** How many parts of the way there are, and how many of them are ready. */
  get progress(): { ready: number; all: number } {
    const all = new Set(this.spans.map((s) => s.item));
    return { ready: [...all].filter((i) => this.ready(i)).length, all: all.size };
  }
  private order(): number[] {
    if (this.loose) {
      const { position } = this.lens;
      const at = this.v.subVectors(position, this.was).multiplyScalar(LEAD).add(position);
      return this.parts
        .map((p, i) => ({
          i,
          d: p.box.distanceToPoint(at),
          out: p.box.distanceToPoint(at) - p.reach,
        }))
        .filter(({ i, out }) => out < ROOM && !this.ready(i))
        .sort((a, b) => Math.max(0, a.out) - Math.max(0, b.out) || a.d - b.d)
        .map(({ i }) => i);
    }
    if (!this.course) return [];
    return soonest(this.spans, startsOf(this.course, this.way.landings), (i) => this.ready(i));
  }
  private v = new Vector3();

  /** Before a frame is drawn, once the city has decided what is seen in it. */
  before(): void {
    if (this.look) {
      const from = performance.now();
      do {
        if (this.look.next().done) this.look = null;
      } while (this.look && performance.now() - from < LOOK);
    }
    const c = this.course;
    const known = this.loose ? 'loose' : c ? `${c.dir} ${c.cut} ${c.resting}` : '';
    if (this.age-- <= 0 || known !== this.known) {
      this.queue = this.order();
      this.age = KEEP;
      this.known = known;
    }
    // what is seen already is recorded by being drawn
    this.now = [];
    for (const i of this.queue) {
      if (this.now.length === MANY) break;
      if (!this.parts[i]!.host.visible && !this.ready(i)) this.now.push(i);
    }
    const dark = !this.loose && c && c.cut >= 0 ? DARK : 1;
    if (this.renewing && !this.look) this.freshen();
    this.budget.open(MESHES * dark, MS * dark);
    this.quiet.set(this.now.flatMap((i) => this.parts[i]!.groups));
    for (const i of this.now) this.parts[i]!.host.visible = true;
  }
  /** After it. */
  after(): void {
    this.frame++;
    for (const i of this.now) {
      const p = this.parts[i]!;
      const s = this.state[i]!;
      p.host.visible = false;
      const wanted = p.groups.some((g) => this.quiet.wanting.has(g));
      s.calm = wanted ? 0 : s.last === this.frame - 1 ? s.calm + 1 : 1;
      s.last = this.frame;
      if (s.calm >= TURN) {
        s.version = versions(p);
        s.calm = 0;
      }
    }
    this.now = [];
    this.was.copy(this.lens.position);
    this.quiet.clear();
  }
}
