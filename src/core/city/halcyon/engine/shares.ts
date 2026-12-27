import type { BundleGroup, Material, Object3D, Scene } from 'three/webgpu';

/** Meshes that cost about as much to prepare as one new material with its ten or so shaders. */
const MESHES = 40;
/** Milliseconds: a frame quicker than the first lets the next share grow by two, one slower than the second starts again from the smallest. */
const QUICK = 25;
const SLOW = 60;
/** Largest share, in new materials. Some kinds of material come in rows and cost a tenth of a second each. */
const MOST = 7;

/** Shows or hides an object by force: the city's own updates decide in every frame what is visible, and must not undo it. Returns the way back. */
export function force(o: Object3D, visible: boolean): () => void {
  const was = o.visible;
  Object.defineProperty(o, 'visible', { configurable: true, get: () => visible, set: () => {} });
  return () => {
    delete (o as { visible?: boolean }).visible;
    o.visible = was;
  };
}

/** Groups are opened, so that their contents can come one by one. A recorded group stays whole, or it would be recorded with parts missing. */
const open = (o: Object3D): Object3D[] =>
  o.type === 'Group' && !(o as BundleGroup).isBundleGroup ? o.children : [o];

/** One loading frame to be drawn, and how much of the whole is done after it. */
export interface Share {
  draw(): void;
  done: number;
}

/**
 * Hidden loading frames, each with a small share of the scene, so that none holds the page up for long: first the lens alone, then the city
 * piece by piece, and last all of it together. Every frame costs some time of its own, so the shares grow while the work is light.
 * `core` is the one recorded group large enough to be opened as well. `even` asks for that many shares of one size instead.
 * `least` is the smallest share: every frame costs some time of its own, which on a slow phone is most of it.
 */
export function* shares(
  frame: () => void,
  scene: Scene,
  groups: readonly Object3D[],
  core: BundleGroup,
  even = 0,
  least = 1,
): Generator<Share> {
  const all = [
    ...groups.flatMap((g) => g.children).flatMap((o) => (o === core ? core.children : open(o))),
    ...scene.children.filter((c) => !groups.includes(c) && !(c as { isLight?: boolean }).isLight),
  ];
  const known = new Set<Material>();
  const cost = all.map((o) => {
    let n = 0;
    o.traverse((c) => {
      const m = (c as { material?: Material | Material[] }).material;
      if (!m) return;
      n += 1 / MESHES;
      for (const one of [m].flat()) {
        if (!known.has(one)) {
          known.add(one);
          n++;
        }
      }
    });
    return n;
  });
  const whole = cost.reduce((a, b) => a + b, 0);
  let took = 0;
  const only = (mine: Set<Object3D>): void => {
    const back = all.filter((o) => !mine.has(o)).map((o) => force(o, false));
    const from = performance.now();
    core.needsUpdate = true; // recorded anew, or it would replay the share before
    try {
      frame();
    } finally {
      back.forEach((f) => f());
      took = performance.now() - from;
    }
  };
  yield { draw: () => only(new Set()), done: 0 };
  for (let i = 0, size = even ? whole / even : least, sum = 0; i < all.length;) {
    const mine = new Set<Object3D>();
    let n = 0;
    do {
      mine.add(all[i]!);
      n += cost[i++]!;
    } while (i < all.length && n + cost[i]! <= size);
    sum += n;
    yield { draw: () => only(mine), done: sum / whole };
    if (!even) size = took < QUICK ? Math.min(MOST, size + 2) : took > SLOW ? least : size;
  }
  yield {
    draw: () => {
      core.needsUpdate = true;
      frame();
    },
    done: 1,
  };
}
