/**
 * Cooperative work splitting: run a list of steps in order, giving the main thread back whenever
 * a time budget is spent, so input and paint are never blocked for long (INP, Lighthouse TBT).
 * Used by the scene to build its world part by part (phase 10 T3, ADR-043).
 */

/** Yield to the main thread: `scheduler.yield()` where it exists, else a 0 ms macrotask. */
export function yieldToMain(): Promise<void> {
  const scheduler = (globalThis as { scheduler?: { yield?: () => Promise<void> } }).scheduler;
  if (typeof scheduler?.yield === 'function') return scheduler.yield();
  return new Promise((resolve) => setTimeout(resolve, 0));
}

export interface ChunkOptions {
  /** Longest stretch of steps before yielding, in ms. A single slower step still runs whole. */
  budgetMs?: number;
  /** Stop before the next step (e.g. disposed meanwhile). */
  cancelled?: () => boolean;
  now?: () => number;
  yield?: () => Promise<void>;
}

/** Runs `steps` in order; resolves `false` if cancelled before finishing, else `true`. */
export async function runChunked(
  steps: ReadonlyArray<() => void>,
  {
    budgetMs = 40,
    cancelled = () => false,
    now = () => performance.now(),
    yield: pause = yieldToMain,
  }: ChunkOptions = {},
): Promise<boolean> {
  let start = now();
  for (const step of steps) {
    if (now() - start >= budgetMs) {
      await pause();
      start = now();
    }
    if (cancelled()) return false;
    step();
  }
  return true;
}
