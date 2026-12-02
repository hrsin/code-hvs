import {
  createFpsProbe,
  detectTier,
  downgrade,
  isWeakGpu,
  QUALITY_STORAGE_KEY,
  readOverride,
  TIER_CONFIG,
} from '@core/scene/quality';
import { describe, expect, it } from 'vitest';

const desktop = { webgl2: true, cores: 12, memory: 8, gpu: 'ANGLE (NVIDIA GeForce RTX 3060)' };

describe('detectTier', () => {
  it('desktop with a discrete GPU → high', () => {
    expect(detectTier(desktop)).toBe('high');
  });

  it('no WebGL2 → off', () => {
    expect(detectTier({ ...desktop, webgl2: false })).toBe('off');
  });

  it('saveData or a weak/software GPU → low', () => {
    expect(detectTier({ ...desktop, saveData: true })).toBe('low');
    expect(detectTier({ ...desktop, gpu: 'Google SwiftShader' })).toBe('low');
    expect(detectTier({ ...desktop, gpu: 'Intel(R) HD Graphics 520' })).toBe('low');
  });

  it('few cores or little memory → low / medium', () => {
    expect(detectTier({ ...desktop, cores: 2 })).toBe('low');
    expect(detectTier({ ...desktop, memory: 2 })).toBe('low');
    expect(detectTier({ ...desktop, cores: 4 })).toBe('medium');
    expect(detectTier({ ...desktop, memory: 4 })).toBe('medium');
  });

  it('touch devices and reduced motion cap at medium', () => {
    expect(detectTier({ ...desktop, touch: true })).toBe('medium');
    expect(detectTier({ ...desktop, reducedMotion: true })).toBe('medium');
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
  it('scales DPR, post-processing and particles down the tiers', () => {
    expect([TIER_CONFIG.high.maxDpr, TIER_CONFIG.medium.maxDpr, TIER_CONFIG.low.maxDpr]).toEqual([
      2, 1.5, 1,
    ]);
    expect(TIER_CONFIG.high.chromaticAberration).toBe(true);
    expect(TIER_CONFIG.medium.chromaticAberration).toBe(false);
    expect(TIER_CONFIG.low.postfx).toBe(false);
    expect(TIER_CONFIG.high.particles).toBeGreaterThan(TIER_CONFIG.medium.particles);
    expect(TIER_CONFIG.medium.particles).toBeGreaterThan(TIER_CONFIG.low.particles);
  });

  it('downgrades one step and never automatically to off', () => {
    expect(downgrade('high')).toBe('medium');
    expect(downgrade('medium')).toBe('low');
    expect(downgrade('low')).toBe('low');
    expect(downgrade('off')).toBe('off');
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
