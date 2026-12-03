/**
 * Quality tiers (Brief §7.5): what each tier turns on, how the first tier is picked, the
 * `?quality=` / localStorage override, and the 2-second FPS probe that steps down one tier.
 * Detection is split into `readSignals` (touches the browser) and `detectTier` (pure, tested).
 */
import { QUALITY_TIERS, type QualityTier } from './types';

export type RenderTier = Exclude<QualityTier, 'off'>;

export interface TierConfig {
  maxDpr: number;
  /** MSAA; fixed when the renderer is created. */
  antialias: boolean;
  postfx: boolean;
  chromaticAberration: boolean;
  /** Multiplier for particle counts (props read it in phase 06). */
  particles: number;
  shadows: boolean;
  /** Skyline windows stop flickering (no per-frame shader work). */
  staticSkyline: boolean;
  /** Screen-space gravitational lensing around the singularity (final pass). */
  lensing: boolean;
}

export const TIER_CONFIG: Readonly<Record<RenderTier, TierConfig>> = {
  high: {
    maxDpr: 2,
    antialias: true,
    postfx: true,
    chromaticAberration: true,
    particles: 1,
    shadows: true,
    staticSkyline: false,
    lensing: true,
  },
  medium: {
    maxDpr: 1.5,
    antialias: false,
    postfx: true,
    chromaticAberration: false,
    particles: 0.5,
    shadows: false,
    staticSkyline: false,
    lensing: false,
  },
  low: {
    maxDpr: 1,
    antialias: false,
    postfx: false,
    chromaticAberration: false,
    particles: 0.2,
    shadows: false,
    staticSkyline: true,
    lensing: false,
  },
};

export interface DeviceSignals {
  webgl2: boolean;
  cores?: number;
  /** GiB (navigator.deviceMemory, Chromium only; capped at 8 by the browser). */
  memory?: number;
  gpu?: string;
  saveData?: boolean;
  reducedMotion?: boolean;
  /** Coarse pointer only (phones, tablets). */
  touch?: boolean;
}

/** Integrated or software renderers that cannot hold 45 fps with bloom. */
const WEAK_GPU =
  /swiftshader|llvmpipe|softpipe|software|basic render|intel\(r\) (hd|uhd) graphics (2|3|4|5)\d{2}\b|intel hd graphics|mali-[4t]\d|adreno \(tm\) [1-5]\d{2}\b|powervr|videocore/i;

export function isWeakGpu(gpu: string | undefined): boolean {
  return !!gpu && WEAK_GPU.test(gpu);
}

export function detectTier(s: DeviceSignals): QualityTier {
  if (!s.webgl2) return 'off';
  if (s.saveData || isWeakGpu(s.gpu)) return 'low';
  const cores = s.cores ?? 4;
  const memory = s.memory ?? 4;
  if (cores <= 2 || memory <= 2) return 'low';
  // Reduced motion caps at medium: fewer particles and no chromatic aberration.
  if (cores <= 4 || memory <= 4 || s.touch || s.reducedMotion) return 'medium';
  return 'high';
}

/** One step down. `low` is the floor for automatic changes: only an explicit choice turns 3D off. */
export function downgrade(tier: QualityTier): QualityTier {
  return tier === 'high' ? 'medium' : tier === 'medium' ? 'low' : tier;
}

export const QUALITY_STORAGE_KEY = 'hvs:quality';

function isTier(v: string | null | undefined): v is QualityTier {
  return !!v && (QUALITY_TIERS as readonly string[]).includes(v);
}

/**
 * `?quality=high|medium|low|off` wins and is remembered; `?quality=auto` forgets it. Otherwise
 * the remembered value applies. Storage may throw (privacy modes), which means "no override".
 */
export function readOverride(
  search: string,
  storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | null,
): QualityTier | null {
  const param = new URLSearchParams(search).get('quality');
  try {
    if (param === 'auto') {
      storage?.removeItem(QUALITY_STORAGE_KEY);
      return null;
    }
    if (isTier(param)) {
      storage?.setItem(QUALITY_STORAGE_KEY, param);
      return param;
    }
    const stored = storage?.getItem(QUALITY_STORAGE_KEY);
    return isTier(stored) ? stored : null;
  } catch {
    return isTier(param) ? param : null;
  }
}

export interface FpsProbe {
  /** Feed each frame's delta (s). Returns the verdict once the window has elapsed. */
  feed(dt: number): 'pending' | 'ok' | 'downgrade';
}

/** Average FPS over `window` seconds after `warmup` seconds (shader compiles, first uploads). */
export function createFpsProbe({ window = 2, warmup = 0.5, minFps = 45 } = {}): FpsProbe {
  let time = 0;
  let frames = 0;
  let verdict: 'pending' | 'ok' | 'downgrade' = 'pending';
  return {
    feed(dt) {
      if (verdict !== 'pending' || dt <= 0) return verdict;
      if (warmup > 0) {
        warmup -= dt;
        return verdict;
      }
      time += dt;
      frames += 1;
      if (time >= window) verdict = frames / time < minFps ? 'downgrade' : 'ok';
      return verdict;
    },
  };
}

export interface TierDecision {
  tier: QualityTier;
  /** The FPS probe may step it down (no explicit choice was made). */
  auto: boolean;
  /** `off` because WebGL2 is missing, not because someone chose it. */
  unsupported: boolean;
}

/** Override (URL/storage) > explicit option > detection. Signals are read only when needed. */
export function resolveTier(
  requested: QualityTier | 'auto',
  override: QualityTier | null,
  signals: () => DeviceSignals,
): TierDecision {
  const s = signals();
  if (!s.webgl2) return { tier: 'off', auto: false, unsupported: true };
  if (override) return { tier: override, auto: false, unsupported: false };
  if (requested !== 'auto') return { tier: requested, auto: false, unsupported: false };
  return { tier: detectTier(s), auto: true, unsupported: false };
}
