import type { WebGPURenderer } from 'three/webgpu';

/** Milliseconds of work after which the page gets a turn. Half of what a visitor starts to notice, because one step may run over. */
const TURN = 24;
/** Longest wait for the graphics card, in case the browser never says that it is done. */
const LIMIT = 20000;
const later = (ms = 0): Promise<void> => new Promise((f) => setTimeout(f, ms));

/**
 * Lets the page answer while the city is being built. The builders stop at many small places; only when enough time has
 * passed is one of them really a pause, because each pause costs a few milliseconds of its own.
 */
export class Pace {
  private since = performance.now();
  /** `turn` resolves when the builder may go on; without it, that is after the page's own turn. */
  constructor(private turn: () => Promise<void> = later) {}
  async rest(): Promise<void> {
    if (performance.now() - this.since < TURN) return;
    await this.turn();
    this.since = performance.now();
  }
}

/** Runs a builder that stops at places to rest straight through, for small jobs. */
export function finish<X>(g: Generator<unknown, X>): X {
  let n = g.next();
  while (!n.done) n = g.next();
  return n.value;
}

/**
 * Resolves once the graphics card has caught up with what it was sent.
 *
 * WebGL 2 finishes a shader only when it is first drawn with, and never says so: the page can send the whole city, call itself
 * ready, and then stand still for six seconds at the next call. Asking a fence, without waiting on it, keeps the page alive.
 * WebGPU has its own answer, but with several tabs loading at once the browser may hold it back until the page draws again,
 * so there the wait is short.
 */
export async function caughtUp(r: WebGPURenderer): Promise<void> {
  const { device, gl } = r.backend as unknown as {
    device?: GPUDevice;
    gl?: WebGL2RenderingContext;
  };
  if (device) {
    await Promise.race([device.queue.onSubmittedWorkDone(), later(1500)]);
    return;
  }
  const fence = gl?.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
  if (!gl || !fence) return;
  gl.flush();
  const from = performance.now();
  while (
    !gl.isContextLost() &&
    gl.getSyncParameter(fence, gl.SYNC_STATUS) !== gl.SIGNALED &&
    performance.now() - from < LIMIT
  ) {
    await later(8);
  }
  gl.deleteSync(fence);
}
