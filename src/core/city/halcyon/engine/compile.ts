import type { Scene, WebGPURenderer } from 'three/webgpu';
import { bundlesOf } from './bundles';
import type { Share } from './shares';
interface Used {
  usedTimes: number;
}
interface Drawn {
  pipeline: Used & { vertexProgram: Used; fragmentProgram: Used };
}
interface Backend {
  createRenderPipeline(o: Drawn, promises: Promise<void>[] | null): void;
  draw(o: unknown, info: unknown): void;
}

/**
 * three.js draws the scene for the lens once in every tick of the display, and leaves it out if asked again within the same one. Loading frames are often
 * quicker than that, so each must count as a tick of its own.
 */
export function newTick(r: WebGPURenderer): void {
  (r as unknown as { _nodes: { nodeFrame: { update(): void } } })._nodes.nodeFrame.update();
}
/** Milliseconds after which the city is shown even if a shader is still being built: a stutter is better than no city. */
const LIMIT = 25000;

/**
 * Builds every shader a frame needs side by side instead of one after another.
 *
 * Drawn normally, each new shader is compiled the moment it is first used, and the page waits for all of them in a queue: about four seconds here.
 * three.js can compile in parallel, but its `compileAsync` leaves out recorded groups, shadows and the lens passes. So the hidden loading
 * frames are run through the ordinary renderer with drawing switched off, each shader they ask for is started in the background, and the
 * frames are then drawn for real once all are ready. Each shader is counted as in use once more than it is: a part of the city hidden for the
 * next loading frame would otherwise take its half-built shaders with it. Check against `createRenderPipeline` and `draw` in both back ends when three.js is updated.
 */
export async function compileFrames(
  r: WebGPURenderer,
  scene: Scene,
  frames: Iterable<Share>,
  pause: () => Promise<void>,
  onProgress: (share: number) => void = () => {},
): Promise<number> {
  const b = r.backend as unknown as Backend;
  const device = (r.backend as unknown as { device?: GPUDevice }).device;
  const make = b.createRenderPipeline;
  const draw = b.draw;
  const jobs: Promise<void>[] = [];
  let done = 0;
  b.createRenderPipeline = function (o, promises) {
    const own = promises ?? jobs;
    const n = own.length;
    const p = o.pipeline;
    for (const u of [p, p.vertexProgram, p.fragmentProgram]) u.usedTimes++;
    make.call(this, o, own);
    if (own === jobs && !device) {
      for (const j of jobs.slice(n)) {
        void j.then(() => {
          done++;
        });
      }
    }
  };
  b.draw = () => {};
  // With WebGPU the finished shader is what counts. three.js also waits for the browser's "no errors" for each, and with several tabs loading at once the browser sometimes never sends the last of those.
  const built: Promise<unknown>[] = [];
  if (device) {
    device.createRenderPipelineAsync = function (d) {
      const p = GPUDevice.prototype.createRenderPipelineAsync.call(device, d);
      built.push(p);
      void p.then(
        () => {
          done++;
        },
        () => {},
      );
      return p;
    };
  }
  try {
    for (const s of frames) {
      newTick(r);
      s.draw();
      onProgress(0.5 * s.done);
      await pause();
    }
  } finally {
    b.createRenderPipeline = make;
    b.draw = draw;
    if (device) {
      delete (device as { createRenderPipelineAsync?: unknown }).createRenderPipelineAsync;
    }
  }
  const all = device ? Promise.allSettled(built).then(() => pause()) : Promise.all(jobs);
  const from = performance.now();
  let open = true;
  void all.finally(() => {
    open = false;
  });
  while (open && performance.now() - from < LIMIT) {
    onProgress(0.5 + (0.5 * done) / Math.max(1, jobs.length));
    await Promise.race([all, new Promise((f) => setTimeout(f, 40))]);
  }
  // groups recorded while drawing was off are empty
  for (const g of bundlesOf(scene)) g.needsUpdate = true;
  return jobs.length;
}
