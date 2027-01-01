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

/** The answer to an order that was placed before the city was asked for (film/ahead.ts); null if it was for another city. */
export type Planned = (order: Order) => (() => Promise<Made | null>) | null;

/** The same city: only then is an answer worked out earlier of any use. */
export const sameOrder = (a: Order, b: Order): boolean =>
  a.q.near === b.q.near &&
  a.q.route === b.q.route &&
  a.q.plain === b.q.plain &&
  a.route.length === b.route.length &&
  a.route.every((p, i) => p.x === b.route[i]!.x && p.y === b.route[i]!.y && p.z === b.route[i]!.z);

/** Longest the page waits for the worker once it has nothing else to do. After that it builds the skyline itself. */
const PATIENCE = 1500;

/**
 * Has a worker plan the skyline and build its shapes while the page fetches its files (ADR-122). The answer waits until it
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
