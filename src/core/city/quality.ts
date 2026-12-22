/**
 * Which quality the city starts at, the `?quality=` / localStorage override, and the resolution that
 * follows the frame rate (governor.ts also steps the tier down). What each tier draws is in
 * engine/quality.ts. Detection is split into `readSignals` (touches the browser) and `detectTier`
 * (pure, tested).
 */
import type { Tier } from './engine/quality';

/** `off`: no 3D, the sections over a still picture of the city. */
export const QUALITY_TIERS = ['high', 'medium', 'low', 'phone', 'off'] as const;
export type QualityTier = Tier | 'off';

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

/** No graphics card: the browser draws WebGL on the processor, and the city takes 40 to 100 s to start. */
const SOFTWARE_GPU = /swiftshader|llvmpipe|softpipe|software|basic render/i;

/** Integrated graphics that cannot hold 45 fps with bloom. */
const WEAK_GPU =
  /intel(\(r\))? u?hd graphics|mali-[4t]\d|adreno \(tm\) [1-5]\d{2}\b|powervr|videocore/i;

/**
 * Cards that run the city well, but not at `high`: entry and older GeForce and Radeon, and the better integrated
 * ones. Firefox names a stand-in for every newer card ("GeForce GTX 980, or similar"), which says nothing.
 */
const MID_GPU =
  /rtx (20|30|40|50)50\b|gtx \d{3,4}\b|geforce mx ?\d|quadro|(rtx a|t)\d{3,4}\b|radeon rx [4-5]\d{2}\b|radeon rx (5[3-5]|6[3-5]|7[3-5])\d0|radeon(\(tm\))?( \d{3}m| pro| vega \d+)?( graphics)?( \(|,|\)|$)|iris|intel(\(r\))? (arc|graphics)/i;

export function isSoftwareGpu(gpu: string | undefined): boolean {
  return !!gpu && SOFTWARE_GPU.test(gpu);
}

export function isWeakGpu(gpu: string | undefined): boolean {
  return !!gpu && WEAK_GPU.test(gpu);
}

export function isMidGpu(gpu: string | undefined): boolean {
  return !!gpu && !/or similar/i.test(gpu) && MID_GPU.test(gpu);
}

export function detectTier(s: DeviceSignals): QualityTier {
  if (!s.webgl2 || isSoftwareGpu(s.gpu)) return 'off';
  // Phones and tablets: a small, very dense screen, a slow link and a tiled GPU. A tier of their own.
  if (s.touch) return 'phone';
  if (s.saveData || isWeakGpu(s.gpu)) return 'low';
  const cores = s.cores ?? 4;
  // Safari and Firefox don't say: judge them by the rest, and let the FPS probe correct it.
  const memory = s.memory ?? 8;
  if (cores <= 2 || memory <= 2) return 'low';
  // Reduced motion caps at medium: fewer particles and no chromatic aberration.
  if (cores <= 4 || memory <= 4 || s.reducedMotion || isMidGpu(s.gpu)) return 'medium';
  return 'high';
}

/**
 * One step down. `low` is the floor for automatic changes: only an explicit choice turns 3D off; `phone`
 * lowers its resolution instead (createSharpness).
 */
export function downgrade(tier: Tier): Tier {
  if (tier === 'phone') return 'phone';
  return tier === 'high' ? 'medium' : 'low';
}

export const QUALITY_STORAGE_KEY = 'hvs:quality';

function isTier(v: string | null | undefined): v is QualityTier {
  return !!v && (QUALITY_TIERS as readonly string[]).includes(v);
}

/**
 * `?quality=high|medium|low|phone|off` wins and is remembered; `?quality=auto` forgets it. Otherwise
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

export interface Sharpness {
  /** Feed each frame's delta (s). Returns the new pixel ratio when it should change, else null. */
  feed(dt: number): number | null;
  /** The frame rate, while it is too low and fewer pixels cannot help (any more); else null. */
  readonly stuck: number | null;
}

/**
 * Lowers the pixel ratio step by step while frames come slower than `minFps`, and raises it again once they have been
 * quick for a while. After one try at coming back up, the level that proved too much is not tried again. If two steps in
 * a row bring little (a third fewer pixels should bring half as many frames again), the pixels were not what was slow (a
 * 30 Hz power saver, a busy processor): back to the top, and leave it there.
 */
export function createSharpness({
  max,
  min,
  step = 0.8,
  window = 1.5,
  warmup = 2,
  minFps = 45,
}: {
  max: number;
  min: number;
  step?: number;
  window?: number;
  warmup?: number;
  /** A function if it may change on the way. */
  minFps?: number | (() => number);
}): Sharpness {
  let dpr = max;
  let ceiling = max;
  let wait = warmup;
  let time = 0;
  let frames = 0;
  let before = 0; // the frame rate that led to the last step down; 0 when the last window was fine
  let useless = 0; // steps down in a row that brought little
  let quick = 0; // windows in a row with room to spare
  let raised = false; // it has come back up once
  let done = false;
  let stuck: number | null = null;
  const set = (next: number) => {
    wait = 0.3; // the resize itself takes a few frames
    return (dpr = next);
  };
  return {
    get stuck() {
      return stuck;
    },
    feed(dt) {
      if (done || dt <= 0) return null;
      if (wait > 0) {
        wait -= dt;
        return null;
      }
      time += dt;
      frames += 1;
      if (time < window) return null;
      const fps = frames / time;
      time = 0;
      frames = 0;

      const enough = typeof minFps === 'function' ? minFps() : minFps;
      if (fps >= enough) {
        before = useless = 0;
        stuck = null;
        quick = fps >= Math.min(enough + 5, 57) ? quick + 1 : 0;
        if (quick < 3 || dpr >= ceiling) return null;
        quick = 0;
        raised = true;
        return set(Math.min(ceiling, dpr / step));
      }
      quick = 0;
      useless = before > 0 && fps < before * 1.15 ? useless + 1 : 0;
      if (useless >= 2) {
        done = true;
        stuck = fps;
        return set(max);
      }
      before = dpr > min ? fps : 0; // each step is judged once
      if (dpr <= min) {
        stuck = fps;
        return null;
      }
      const next = Math.max(min, dpr * step);
      if (raised) ceiling = next;
      return set(next);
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
