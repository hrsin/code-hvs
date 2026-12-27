import type { Object3D, WebGPURenderer } from 'three/webgpu';
import { force } from './shares';

interface Used {
  usedTimes: number;
}
interface Drawn {
  object: Object3D;
  pipeline: Used & { vertexProgram: Used; fragmentProgram: Used };
}
interface Backend {
  createRenderPipeline(o: Drawn, promises: Promise<void>[] | null): void;
  draw(o: Drawn, info: unknown): void;
}

/** Milliseconds after which a shader still being built is left to finish on its own: until then its object is simply not drawn. */
const LIMIT = 10000;

/** Resolves with the work, or rejects as soon as the signal does. */
export function unless<X>(signal: AbortSignal, work: Promise<X>): Promise<X> {
  return new Promise<X>((ok, no) => {
    const stop = (): void => no(signal.reason as Error);
    if (signal.aborted) stop();
    signal.addEventListener('abort', stop, { once: true });
    work.then(ok, no).finally(() => signal.removeEventListener('abort', stop));
  });
}

/**
 * Builds the shaders and buffers of things the visitor does not see yet, while the city goes on being drawn. Each list of
 * things goes through one ordinary frame, so that every pass asks for exactly the shaders it will need, but none is
 * drawn, and its shaders are built in the background. `drawn` resolves after the next frame. For plain objects: recorded
 * groups have `Preparer`. Check `createRenderPipeline` and `draw` in both back ends when three.js is updated.
 */
export async function buildUnseen(
  r: WebGPURenderer,
  lists: readonly (readonly Object3D[])[],
  drawn: () => Promise<void>,
  signal: AbortSignal,
  tell: (share: number) => void = () => {},
): Promise<void> {
  const b = r.backend as unknown as Backend;
  const { draw, createRenderPipeline: make } = b;
  const hidden = new Set<Object3D>();
  const jobs: Promise<void>[] = [];
  let back: (() => void)[] = [];
  const restore = (): void => {
    back.reverse().forEach((f) => f());
    back = [];
  };
  /** Opens the hidden groups that an object is in, without the rest of what they hold. */
  const open = (o: Object3D, list: readonly Object3D[]): void => {
    for (let c = o, p = o.parent; p; c = p, p = p.parent) {
      if (p.visible) continue;
      for (const s of p.children) if (s !== c && !list.includes(s)) back.push(force(s, false));
      back.push(force(p, true));
    }
  };
  b.draw = function (o, info) {
    if (!hidden.has(o.object)) draw.call(this, o, info);
  };
  b.createRenderPipeline = function (o, promises) {
    if (promises || !hidden.has(o.object)) {
      make.call(this, o, promises);
      return;
    }
    // counted as in use once more than it is, or hiding the object again could take the unfinished shader away
    const p = o.pipeline;
    for (const u of [p, p.vertexProgram, p.fragmentProgram]) u.usedTimes++;
    make.call(this, o, jobs);
  };
  try {
    for (const [i, list] of lists.entries()) {
      signal.throwIfAborted();
      for (const root of list) {
        open(root, list);
        root.traverse((o) => {
          hidden.add(o);
          const culled = o.frustumCulled;
          o.frustumCulled = false;
          back.push(force(o, true), () => {
            o.frustumCulled = culled;
          });
        });
      }
      await unless(signal, drawn());
      restore();
      tell((i + 1) / lists.length);
    }
    const late = new Promise<void>((f) => setTimeout(f, LIMIT));
    await unless(signal, Promise.race([Promise.all(jobs), late]));
  } finally {
    restore();
    b.draw = draw;
    b.createRenderPipeline = make;
  }
}
