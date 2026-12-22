import {
  createFpsProbe,
  createSharpness,
  detectTier,
  downgrade,
  isWeakGpu,
  QUALITY_STORAGE_KEY,
  readOverride,
  resolveTier,
} from '@core/city/quality';
import { TIERS } from '@core/city/engine/quality';
import { describe, expect, it } from 'vitest';

const desktop = { webgl2: true, cores: 12, memory: 8, gpu: 'ANGLE (NVIDIA GeForce RTX 3060)' };

describe('detectTier', () => {
  it('desktop with a discrete GPU → high', () => {
    expect(detectTier(desktop)).toBe('high');
  });

  it('no WebGL2 → off', () => {
    expect(detectTier({ ...desktop, webgl2: false })).toBe('off');
  });

  it('no graphics card (WebGL drawn in software) → off', () => {
    for (const gpu of [
      'ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero)), SwiftShader driver)',
      'llvmpipe (LLVM 17.0.6, 256 bits)',
      'ANGLE (Microsoft, Microsoft Basic Render Driver Direct3D11 vs_5_0 ps_5_0)',
    ])
      expect(detectTier({ ...desktop, gpu }), gpu).toBe('off');
  });

  it('an explicit choice still turns 3D on without a graphics card', () => {
    const signals = () => ({ ...desktop, gpu: 'Google SwiftShader' });
    expect(resolveTier('auto', null, signals).tier).toBe('off');
    expect(resolveTier('auto', 'low', signals).tier).toBe('low');
  });

  it('saveData or a weak GPU → low', () => {
    expect(detectTier({ ...desktop, saveData: true })).toBe('low');
    expect(detectTier({ ...desktop, gpu: 'Intel(R) HD Graphics 520' })).toBe('low');
  });

  it('few cores or little memory → low / medium', () => {
    expect(detectTier({ ...desktop, cores: 2 })).toBe('low');
    expect(detectTier({ ...desktop, memory: 2 })).toBe('low');
    expect(detectTier({ ...desktop, cores: 4 })).toBe('medium');
    expect(detectTier({ ...desktop, memory: 4 })).toBe('medium');
  });

  it('touch devices get the phone tier, however weak or strong', () => {
    expect(detectTier({ ...desktop, touch: true })).toBe('phone');
    expect(detectTier({ ...desktop, touch: true, cores: 2, saveData: true })).toBe('phone');
    expect(detectTier({ ...desktop, touch: true, gpu: 'Adreno (TM) 506' })).toBe('phone');
    expect(detectTier({ ...desktop, touch: true, webgl2: false })).toBe('off');
  });

  it('reduced motion caps at medium', () => {
    expect(detectTier({ ...desktop, reducedMotion: true })).toBe('medium');
  });

  it('a browser that hides its memory is judged by its cores', () => {
    expect(detectTier({ webgl2: true, cores: 8, gpu: 'Apple GPU' })).toBe('high');
  });

  it('unknown cores/memory assume a mid device', () => {
    expect(detectTier({ webgl2: true })).toBe('medium');
  });

  it('recognises weak GPUs without flagging modern ones', () => {
    expect(isWeakGpu('Mali-T880')).toBe(true);
    expect(isWeakGpu('Adreno (TM) 506')).toBe(true);
    expect(isWeakGpu('Adreno (TM) 740')).toBe(false);
    expect(isWeakGpu('Apple M2')).toBe(false);
    expect(isWeakGpu('Intel(R) Iris(R) Xe Graphics')).toBe(false);
    expect(isWeakGpu(undefined)).toBe(false);
  });
});

describe('tier config', () => {
  it('never draws more on a lower tier (world parts allocate for high)', () => {
    const { high, medium, low, phone } = TIERS;
    for (const key of ['rain', 'flyers', 'cars', 'people'] as const)
      expect(phone[key], key).toBeLessThanOrEqual(high[key]);
    for (const key of ['dpr', 'rain', 'flyers', 'cars', 'people'] as const) {
      expect(medium[key], key).toBeLessThanOrEqual(high[key]);
      expect(low[key], key).toBeLessThanOrEqual(medium[key]);
    }
    expect([high.bloom, medium.bloom, low.bloom]).toEqual([true, true, false]);
  });

  it('downgrades one step and never automatically to off', () => {
    expect(downgrade('high')).toBe('medium');
    expect(downgrade('medium')).toBe('low');
    expect(downgrade('low')).toBe('low');
    expect(downgrade('phone')).toBe('phone'); // it lowers its resolution instead
  });
});

describe('readOverride', () => {
  const memStorage = () => {
    const m = new Map<string, string>();
    return {
      getItem: (k: string) => m.get(k) ?? null,
      setItem: (k: string, v: string) => void m.set(k, v),
      removeItem: (k: string) => void m.delete(k),
      m,
    };
  };

  it('the URL wins and is remembered', () => {
    const s = memStorage();
    expect(readOverride('?quality=low', s)).toBe('low');
    expect(s.m.get(QUALITY_STORAGE_KEY)).toBe('low');
    expect(readOverride('', s)).toBe('low');
  });

  it('?quality=auto forgets; junk is ignored', () => {
    const s = memStorage();
    s.setItem(QUALITY_STORAGE_KEY, 'off');
    expect(readOverride('?quality=auto', s)).toBeNull();
    expect(readOverride('', s)).toBeNull();
    expect(readOverride('?quality=ultra', s)).toBeNull();
    s.setItem(QUALITY_STORAGE_KEY, 'bogus');
    expect(readOverride('', s)).toBeNull();
  });

  it('survives storage that throws or is missing', () => {
    const throwing = {
      getItem: () => {
        throw new Error('denied');
      },
      setItem: () => {
        throw new Error('denied');
      },
      removeItem: () => {
        throw new Error('denied');
      },
    };
    expect(readOverride('?quality=medium', throwing)).toBe('medium');
    expect(readOverride('', throwing)).toBeNull();
    expect(readOverride('?quality=high', null)).toBe('high');
  });
});

describe('sharpness', () => {
  /** Runs a device whose frame rate depends on the resolution; returns every resolution it was given. */
  const run = (fpsAt: (dpr: number) => number, seconds = 30) => {
    const s = createSharpness({ max: 2, min: 1 });
    let dpr = 2;
    const given: number[] = [];
    for (let t = 0; t < seconds;) {
      const dt = 1 / fpsAt(dpr);
      t += dt;
      const next = s.feed(dt);
      if (next !== null) given.push((dpr = next));
    }
    return given;
  };

  it('stays at the top while the device keeps up', () => {
    expect(run(() => 60)).toEqual([]);
  });

  it('goes down only as far as it has to, tries once to come back, and settles', () => {
    const given = run((dpr) => Math.min(60, 100 / (dpr * dpr)), 120);
    expect(100 / given.at(-1)! ** 2).toBeGreaterThanOrEqual(45);
    expect(given.at(-1)).toBeGreaterThan(1);
    expect(given.length).toBeLessThanOrEqual(4);
  });

  it('stops at its floor when fewer pixels help but not enough', () => {
    expect(run((dpr) => 30 / (dpr * dpr)).at(-1)).toBe(1);
  });

  it('goes back up, for good, when fewer pixels do not help (a power saver, a busy processor)', () => {
    const given = run(() => 30, 120);
    expect(given.at(-1)).toBe(2);
    expect(given.length).toBeLessThanOrEqual(3);
  });

  it('is not led on by small gains', () => {
    expect(run((dpr) => 40 - dpr * 2, 120).at(-1)).toBe(2);
  });

  it('comes back after a heavy stretch', () => {
    const s = createSharpness({ max: 2, min: 1 });
    let dpr = 2;
    let low = 2;
    for (let t = 0; t < 40;) {
      const dt = t < 8 ? (dpr * dpr) / 100 : 1 / 60;
      t += dt;
      dpr = s.feed(dt) ?? dpr;
      low = Math.min(low, dpr);
    }
    expect(low).toBeLessThan(2);
    expect(dpr).toBe(2);
  });
});

describe('FPS probe', () => {
  const run = (fps: number, seconds: number) => {
    const probe = createFpsProbe();
    let v: string = 'pending';
    for (let i = 0; i < fps * seconds; i++) v = probe.feed(1 / fps);
    return v;
  };

  it('stays pending until warm-up + 2 s have elapsed', () => {
    expect(run(60, 2)).toBe('pending');
  });

  it('60 fps passes; 30 fps downgrades; 45 is the threshold', () => {
    expect(run(60, 3)).toBe('ok');
    expect(run(30, 3)).toBe('downgrade');
    expect(run(46, 3)).toBe('ok');
    expect(run(44, 3)).toBe('downgrade');
  });

  it('ignores paused frames (dt = 0) and keeps its verdict', () => {
    const probe = createFpsProbe();
    for (let i = 0; i < 1000; i++) probe.feed(0);
    expect(probe.feed(0)).toBe('pending');
    for (let i = 0; i < 200; i++) probe.feed(1 / 20);
    expect(probe.feed(1 / 120)).toBe('downgrade');
  });
});
