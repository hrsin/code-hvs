/**
 * Which quality the city starts at, and the `?quality=` / localStorage override. What each tier draws, and
 * how the city lowers it by the frame rate, is in halcyon/engine (quality.ts, governor.ts). Detection is split into `readSignals` (touches the browser) and `detectTier`
 * (pure, tested).
 */
import type { Tier } from './engine/quality';

/** `off`: no 3D. The film where the build has one (ADR-146), or the sections over a still picture of the city. */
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
