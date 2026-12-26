import type { Point } from './clearance';
import type { CityPlan, Detail, Shape } from './skyline-plan';

export interface Order {
  /** The camera's route, which the city is planned around. */
  route: Point[];
  q: Detail;
}
export interface Made {
  plan: CityPlan;
  shapes: Map<string, Shape>;
}

/** Longest the page waits for the worker once it has nothing else to do. After that it builds the skyline itself. */
const PATIENCE = 1500;

/**
 * Has a worker plan the skyline and build its shapes while the page fetches its files (ADR-121). The answer waits until it
 * is asked for, and is null if there is no worker, it failed, or it is late: the caller then does the same work itself.
 */
export function skylineAhead(order: Order): () => Promise<Made | null> {
  let worker: Worker;
  try {
    worker = new Worker(new URL('./skyline.worker.ts', import.meta.url), { type: 'module' });
  } catch {
    return () => Promise.resolve(null);
  }
  const made = new Promise<Made | null>((done) => {
    worker.onmessage = (e: MessageEvent<Made>) => done(e.data);
    worker.onerror = worker.onmessageerror = () => done(null);
  });
  void made.then(() => worker.terminate());
  worker.postMessage(order);
  return async () => {
    let timer = 0;
    const late = new Promise<null>((done) => {
      timer = window.setTimeout(() => done(null), PATIENCE);
    });
    const got = await Promise.race([made, late]);
    clearTimeout(timer);
    if (!got) worker.terminate();
    return got;
  };
}
