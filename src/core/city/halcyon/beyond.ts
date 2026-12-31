import type { Object3D } from 'three/webgpu';
import type { Job } from './city/later';
import type { Walls } from './city/walls';
import { buildUnseen } from './engine/unseen';
import type { World } from './world';

/** Milliseconds of work between two turns for the page. */
const SLICE = 8;
/** Meshes of the crowds sent to the graphics card in one frame. */
const CROWDS = 16;
/** Where building the city ends on the way from 0 to 1, and where sorting the walls does. */
const BUILT = 0.45;
const SORTED = 0.85;

const breathe = (): Promise<void> => new Promise((f) => setTimeout(f));

/**
 * What only a visitor who leaves the page's route needs: the rest of the city, the walls to fly against, the gates and
 * the edge (ADR-132). Loaded when first asked for, and once: a load that is stopped or fails keeps what it has finished,
 * nothing half done is ever shown, and the next one goes on from there. One that is asked for while the last is still
 * stopping (that can take until the end of a piece of work) waits for it: two at once would share half-done work.
 */
export class Beyond {
  private jobs: Job[];
  private readonly all: number;
  private walls: Walls | null = null;
  private steps: Generator<void> | null = null;
  private sorted = 0;
  private last: Promise<unknown> = Promise.resolve();
  private unseen: Object3D[][];
  /** Everything is there: nobody has to wait. */
  ready = false;
  constructor(private w: World) {
    this.jobs = w.block.later();
    this.all = this.jobs.length;
    const { gates, edge, block, quality } = w;
    const crowd = block.people.beyond;
    // on a phone the shaders of free flight are left to the first flight, as they always were (ADR-109)
    this.unseen = quality.route
      ? []
      : [
          [gates.group],
          ...edge.group.children.map((o) => [o]),
          ...Array.from({ length: Math.ceil(crowd.length / CROWDS) }, (_, i) =>
            crowd.slice(i * CROWDS, (i + 1) * CROWDS),
          ),
        ];
  }

  load(signal: AbortSignal, tell: (share: number) => void = () => {}): Promise<Walls> {
    const load = this.last.then(() => this.go(signal, tell));
    this.last = load.catch(() => {});
    return load;
  }

  private async go(signal: AbortSignal, tell: (share: number) => void): Promise<Walls> {
    signal.throwIfAborted();
    if (this.ready) return this.walls!;
    await this.build(signal, (s) => tell(s * BUILT));
    const walls = await this.sort(signal, (s) => tell(BUILT + s * (SORTED - BUILT)));
    if (this.unseen.length) {
      const { r } = this.w;
      await buildUnseen(
        r,
        this.unseen,
        () => this.w.drawn(),
        signal,
        (s) => tell(SORTED + s * (1 - SORTED)),
      );
      this.unseen = [];
    }
    tell(1);
    this.ready = true;
    return walls;
  }

  private async build(signal: AbortSignal, tell: (share: number) => void): Promise<void> {
    const rest = this.pace(signal);
    const before = this.jobs.length;
    try {
      while (this.jobs.length) {
        for (const _ of this.jobs[0]!() ?? []) await rest();
        this.jobs.shift();
        tell(1 - this.jobs.length / this.all);
        await rest();
      }
    } finally {
      if (this.jobs.length < before) this.w.grown();
    }
  }
  private async sort(signal: AbortSignal, tell: (share: number) => void): Promise<Walls> {
    const rest = this.pace(signal);
    const walls = (this.walls ??= this.w.walls());
    this.steps ??= walls.prepare();
    try {
      while (!this.steps.next().done) {
        tell(Math.min(1, ++this.sorted / walls.solids));
        await rest();
      }
    } catch (e) {
      // a generator that failed is finished, though the walls are not
      if (!signal.aborted) this.steps = null;
      throw e;
    }
    return walls;
  }
  /** Lets the page have its turn once enough time has passed, and ends the work when the visitor has left. */
  private pace(signal: AbortSignal): () => Promise<void> {
    let since = performance.now();
    return async () => {
      signal.throwIfAborted();
      if (performance.now() - since < SLICE) return;
      await breathe();
      signal.throwIfAborted();
      since = performance.now();
    };
  }
}
