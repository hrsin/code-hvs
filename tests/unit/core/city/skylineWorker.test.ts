// @vitest-environment jsdom
/**
 * The skyline a worker builds ahead of time (ADR-122). This file must not touch three.js: the
 * mock below makes any import of it fail, which is what keeps it out of the worker's download.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { clearance, flatTo } from '@core/city/halcyon/city/clearance';
import { skylineAhead } from '@core/city/halcyon/city/skyline-ahead';
import { planCity, shapeKey, shapeOf, shapesFor } from '@core/city/halcyon/city/skyline-plan';
import { make } from '@core/city/halcyon/city/skyline.worker';
import { TIERS } from '@core/city/halcyon/engine/quality';
import { Rng, SEED } from '@core/city/halcyon/engine/rng';

vi.mock('three/webgpu', () => {
  throw new Error('three.js must stay out of the worker');
});
vi.mock('three', () => {
  throw new Error('three.js must stay out of the worker');
});

/** A short way: every shape near it is built, and a few of them show as much as all. */
const route = Array.from({ length: 12 }, (_, i) => ({ x: 0, y: 300, z: 1200 - i * 9 }));
const order = { route, q: TIERS.phone };

/** A shape as text: arrays that crossed from a worker are of another realm, which `toEqual` minds. */
const bytes = (s: unknown): string =>
  JSON.stringify(s, (_, v: unknown) =>
    ArrayBuffer.isView(v)
      ? Object.prototype.toString.call(v) +
        Buffer.from(v.buffer, v.byteOffset, v.byteLength).toString('base64')
      : v,
  );

/** As the page would plan it itself: once, for it is the expensive part. */
const plan = planCity(clearance(route), true);

describe('the skyline built ahead', () => {
  it('is the one the page would build itself, after crossing from the worker', () => {
    const made = structuredClone(make(order));
    expect(made.plan).toEqual(plan);
    for (const [id, lod] of shapesFor(plan, order.q, flatTo(route)).filter((_, i) => i % 9 === 0))
      expect(made.shapes.get(shapeKey(id, lod))).toSatisfy(
        (s) => bytes(s) === bytes(shapeOf(id, lod, plan.state)),
      );
  });

  it('builds near shapes for a phone only where its route comes close', () => {
    const near = (r: boolean) =>
      shapesFor(plan, { ...order.q, route: r }, (x) => Math.abs(x) + 200).filter(([, l]) => l === 1)
        .length;
    expect(near(true)).toBeLessThanOrEqual(near(false));
    expect(shapesFor(plan, order.q, () => 1e6).every(([, lod]) => lod === 2)).toBe(true);
  });

  it('goes on drawing the same numbers from a state', () => {
    const a = new Rng(SEED);
    for (let i = 0; i < 5000; i++) a.next();
    const b = new Rng(a.state);
    expect([b.fork(3).next(), b.next()]).toEqual([a.fork(3).next(), a.next()]);
  });
});

describe('when the worker is no help, the page is told to build for itself', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });
  const stub = (act: (w: { onerror?: () => void }) => void) => {
    const terminate = vi.fn();
    vi.stubGlobal(
      'Worker',
      class {
        onerror?: () => void;
        terminate = terminate;
        postMessage() {
          act(this);
        }
      },
    );
    return terminate;
  };

  it('no workers here', async () => {
    vi.stubGlobal('Worker', undefined);
    expect(await skylineAhead(order)()).toBeNull();
  });
  it('it fails', async () => {
    const terminate = stub((w) => w.onerror?.());
    expect(await skylineAhead(order)()).toBeNull();
    expect(terminate).toHaveBeenCalled();
  });
  it('it is late', async () => {
    vi.useFakeTimers();
    const terminate = stub(() => {});
    const got = skylineAhead(order)();
    await vi.advanceTimersByTimeAsync(1500);
    expect(await got).toBeNull();
    expect(terminate).toHaveBeenCalled();
  });
});
