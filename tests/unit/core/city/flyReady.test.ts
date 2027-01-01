// @vitest-environment jsdom
/** Before a flight (ADR-147): what is fetched ahead and when, and who is asked whether they want to fly at all. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { DeviceSignals } from '@core/city/quality';
import { fetching, mayPrepare, prepare } from '@core/city/film/ahead';
import type { Errand } from '@core/city/film/ahead.worker';
import { cannotFly, Consent, forgetOldBan, isModest } from '@core/city/film/doubt';
import type { Order } from '@core/city/halcyon/city/skyline-ahead';
import { TIERS } from '@core/city/halcyon/engine/quality';

const made = () => Promise.resolve(null);
const skylineAhead = vi.hoisted(() => vi.fn());
vi.mock('@core/city/halcyon/city/skyline-ahead', async (load) => ({
  ...(await load<object>()),
  skylineAhead,
}));

describe('fetched ahead', () => {
  const ROUTE = [{ x: 1, y: 2, z: 3 }];
  /** Everything asked for, in order. */
  let got: string[];
  let workers: { gone: boolean }[];
  /** The worker answers by itself, unless it is made to break. */
  let broken: boolean;
  let free: boolean;
  let fine: boolean;
  let narrow: boolean;
  let running: ReturnType<typeof prepare> | null;
  const connect = (connection?: object) =>
    Object.defineProperty(navigator, 'connection', { value: connection, configurable: true });

  beforeEach(() => {
    vi.useFakeTimers();
    [got, workers, broken, free, fine, narrow, running] = [[], [], false, true, true, false, null];
    skylineAhead.mockReset().mockReturnValue(made);
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('hover') ? fine : narrow }));
    vi.stubGlobal(
      'Worker',
      class {
        gone = false;
        onmessage?: (m: object) => void;
        onerror?: () => void;
        constructor() {
          workers.push(this);
        }
        postMessage(e: Errand) {
          got.push(...Object.entries(e).map(([k, v]) => `${k} ${String(v).replace(/^.*?\/\/[^/]+/, '')}`)); // prettier-ignore
          queueMicrotask(() =>
            broken
              ? this.onerror?.()
              : this.onmessage?.({ data: { ok: true, ...('route' in e ? { route: ROUTE } : {}) } }),
          );
        }
        terminate() {
          this.gone = true;
        }
      },
    );
    Object.defineProperty(document, 'fonts', {
      value: { load: (f: string) => Promise.resolve(got.push(`font ${f}`)) },
      configurable: true,
    });
  });
  afterEach(() => {
    running?.dispose();
    connect(undefined);
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    delete (document as unknown as Record<string, unknown>).fonts;
    delete (navigator as unknown as Record<string, unknown>).gpu;
  });
  const begin = (tier: 'high' | 'low' = 'high') =>
    (running = prepare({ tier, base: '/halcyon/', code: '/_astro/live.js', free: () => free }));
  const wait = (ms: number) => vi.advanceTimersByTimeAsync(ms);
  const files = () => got.filter((g) => !g.startsWith('font'));

  it('comes in the order in which the city asks for it, and the worker goes', async () => {
    begin();
    await wait(20_000);
    expect(files()).toEqual([
      'code /_astro/live.js',
      'get /halcyon/tex/scans-512-bc7.ktx2',
      'get /halcyon/models/herald.bin',
      'get /halcyon/tex/screens.jpg',
      'route /halcyon/',
      'get /halcyon/tex/scans-1024-bc7.ktx2',
    ]);
    expect(got).toContain('font 40px Federo');
    expect(workers).toEqual([expect.objectContaining({ gone: true })]);
  });

  it('is what this card and this quality use, and no more', async () => {
    const adapter = { features: new Set(['texture-compression-astc']) };
    const gpu = { requestAdapter: () => Promise.resolve(adapter) };
    Object.defineProperty(navigator, 'gpu', { value: gpu, configurable: true });
    begin('low');
    await wait(20_000);
    const { scans, sharp } = TIERS.low;
    expect(sharp).toBe(0);
    expect(files().filter((f) => f.includes('scans'))).toEqual([
      `get /halcyon/tex/scans-${scans}-astc.ktx2`,
    ]);
  });

  it('waits until it has been quiet for a moment, before every piece', async () => {
    free = false; // the film fetches, or the page moves (joined.test.ts)
    begin();
    await wait(5000);
    free = true;
    await wait(250);
    free = false;
    await wait(5000);
    expect(got).toEqual([]);
    free = true;
    await wait(600);
    expect(files()).toHaveLength(1);
    free = false;
    await wait(5000);
    expect(files()).toHaveLength(1);
  });

  it('waits while the tab is away, or the window has no room for the buttons', async () => {
    const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(true);
    begin();
    await wait(5000);
    hidden.mockReturnValue(false);
    narrow = true;
    await wait(5000);
    expect(got).toEqual([]);
    narrow = false;
    await wait(20_000);
    expect(files()).toHaveLength(6);
  });

  it.each([
    ['nothing known of the line', undefined, true, true],
    ['a good one', { effectiveType: '4g' }, true, true],
    ['who saves data', { effectiveType: '4g', saveData: true }, true, false],
    ['3g', { effectiveType: '3g' }, true, false],
    ['slow-2g', { effectiveType: 'slow-2g' }, true, false],
    ['a finger', undefined, false, false],
  ])('for %s: %s', async (_, line, mouse, want) => {
    connect(line);
    fine = mouse;
    expect(mayPrepare()).toBe(want);
    begin();
    await wait(20_000);
    expect(got.length > 0).toBe(want);
  });

  it('ends for good when the line turns slow, or the city is built', async () => {
    begin();
    await wait(600);
    connect({ effectiveType: '3g' });
    await wait(2000);
    connect({ effectiveType: '4g' });
    await wait(20_000);
    expect(files()).toHaveLength(1);
    got = [];
    begin();
    await wait(600);
    running!.stop();
    await wait(20_000);
    expect(files()).toHaveLength(1);
    expect(workers.every((w) => w.gone)).toBe(true);
  });

  it('breaks nothing when its worker does', async () => {
    broken = true;
    begin();
    await wait(20_000);
    expect(files()).toHaveLength(1);
    expect(running!.skyline({ route: ROUTE, q: TIERS.high })).toBeNull();
  });

  it('gives the skyline away once, and only to the same city', async () => {
    const { near, route: along, plain } = TIERS.high;
    const order: Order = { route: ROUTE, q: { near, route: along, plain } };
    const a = begin();
    expect(a.skyline(order)).toBeNull(); // not worked out yet
    await wait(20_000);
    expect(skylineAhead).toHaveBeenCalledExactlyOnceWith(order);
    expect([a.skyline(order), a.skyline(order)]).toEqual([made, null]);
    const other = begin();
    await wait(20_000);
    expect(other.skyline({ ...order, route: [{ ...ROUTE[0]!, x: 1.5 }] })).toBeNull();
  });

  it('asks the film whether it is fetching, or else its videos', () => {
    expect([fetching({ fetching: true }), fetching({ fetching: false })]).toEqual([true, false]);
    expect(fetching({})).toBe(false);
    const v = document.body.appendChild(document.createElement('video'));
    Object.defineProperty(v, 'networkState', { value: v.NETWORK_LOADING });
    expect(fetching({})).toBe(true);
    v.remove();
  });
});

describe('who is asked first', () => {
  const STRONG: DeviceSignals = { webgl2: true, cores: 16, memory: 32, gpu: 'NVIDIA GeForce RTX 4080' }; // prettier-ignore
  it.each<[string, Partial<DeviceSignals>, boolean, boolean]>([
    ['a strong computer', {}, false, false],
    ['one that saves data and wants less motion', { saveData: true, reducedMotion: true }, false, false], // prettier-ignore
    ['a weak chip', { gpu: 'Intel(R) UHD Graphics 620' }, true, false],
    ['few cores', { cores: 2 }, true, false],
    ['no graphics card', { gpu: 'Google SwiftShader' }, true, true],
    ['no WebGL', { webgl2: false }, true, true],
  ])('%s', (_, s, modest, grounded) => {
    expect(isModest({ ...STRONG, ...s })).toBe(modest);
    expect(cannotFly({ ...STRONG, ...s }, false)).toBe(grounded);
    // whoever chose a quality flies, as long as there is anything to draw with
    expect(cannotFly({ ...STRONG, ...s }, true)).toBe(s.webgl2 === false);
  });

  const store = () => {
    const kept = new Map<string, string>();
    return {
      getItem: (k: string) => kept.get(k) ?? null,
      setItem: (k: string, v: string) => void kept.set(k, v),
      removeItem: (k: string) => void kept.delete(k),
    };
  };
  const never = new AbortController().signal;

  it.each([
    ['modest', [true, false]],
    ['slow', [true, true]], // who knows the worse knows the lesser
  ] as const)('a yes to "%s" holds for the visit', async (d, has) => {
    const s = store();
    const c = new Consent(s);
    const show = vi.fn();
    const answer = c.ask(d, never, show);
    expect(show).toHaveBeenCalledOnce();
    expect(c.has(d)).toBe(false);
    c.yes();
    await answer;
    for (const k of [c, new Consent(s)]) {
      expect([k.has('modest'), k.has('slow')]).toEqual(has);
      await k.ask(d, never, show);
    }
    expect(show).toHaveBeenCalledOnce();
  });

  it('a no is not remembered, and a late yes means nothing', async () => {
    const c = new Consent(store());
    const stop = new AbortController();
    const answer = c.ask('modest', stop.signal, () => {});
    stop.abort(new Error('stays'));
    await expect(answer).rejects.toThrow('stays');
    c.yes();
    expect(c.has('modest')).toBe(false);
  });

  it('works where storage is missing or refuses', async () => {
    const no = () => {
      throw new Error('blocked');
    };
    for (const s of [null, { getItem: no, setItem: no }]) {
      const c = new Consent(s);
      const answer = c.ask('slow', never, () => {});
      c.yes();
      await answer;
      expect(c.has('slow')).toBe(true);
    }
    expect(() => forgetOldBan(null)).not.toThrow();
    expect(() => forgetOldBan({ removeItem: no })).not.toThrow();
  });
});
