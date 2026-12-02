/**
 * A recording stand-in for GSAP, so motion presets can be tested in jsdom without real timing.
 * Use with: `vi.mock('gsap', () => gsapModule())` and `vi.mock('gsap/CustomEase', ...)`.
 * `complete(tl)` runs a timeline's queued `call`s and its onComplete callbacks.
 */
import { vi } from 'vitest';

export type Call = [method: string, target: unknown, ...vars: unknown[]];

export class FakeTimeline {
  calls: Call[] = [];
  callbacks: Record<string, () => void> = {};
  killed = false;
  private p = 0;
  constructor(public vars: Record<string, unknown> = {}) {
    registry.timelines.push(this);
  }
  to(t: unknown, v: unknown, pos?: unknown) {
    this.calls.push(['to', t, v, pos]);
    return this;
  }
  fromTo(t: unknown, a: unknown, b: unknown, pos?: unknown) {
    this.calls.push(['fromTo', t, a, b, pos]);
    return this;
  }
  set(t: unknown, v: unknown, pos?: unknown) {
    this.calls.push(['set', t, v, pos]);
    return this;
  }
  call(fn: () => void) {
    this.calls.push(['call', fn]);
    return this;
  }
  eventCallback(name: string, fn: () => void) {
    this.callbacks[name] = fn;
    return this;
  }
  progress(value?: number): number | this {
    if (value === undefined) return this.p;
    this.p = value;
    return this;
  }
  kill() {
    this.killed = true;
    return this;
  }
  /** Every vars object passed to to/fromTo (the end state). */
  get endVars(): Record<string, unknown>[] {
    return this.calls
      .filter(([m]) => m === 'to' || m === 'fromTo')
      .map((c) => (c[0] === 'to' ? c[2] : c[3]) as Record<string, unknown>);
  }
}

export const registry = {
  timelines: [] as FakeTimeline[],
  reset() {
    this.timelines.length = 0;
  },
};

export function complete(tl: FakeTimeline): void {
  tl.progress(1);
  for (const [m, fn] of tl.calls) if (m === 'call') (fn as () => void)();
  (tl.vars.onComplete as (() => void) | undefined)?.();
  tl.callbacks.onComplete?.();
}

export const gsapStub = {
  timeline: vi.fn((vars?: Record<string, unknown>) => new FakeTimeline(vars)),
  set: vi.fn(),
  to: vi.fn(),
  registerPlugin: vi.fn(),
  ticker: { add: vi.fn(), remove: vi.fn(), lagSmoothing: vi.fn() },
};

export const gsapModule = () => ({ gsap: gsapStub, default: gsapStub });
export const customEaseModule = () => ({ CustomEase: { create: vi.fn() } });
