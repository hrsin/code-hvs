/**
 * Reads the device signals tier detection needs. The WebGL probe uses a throwaway canvas and
 * releases its context at once, so it never counts against the browser's context limit.
 */
import { prefersReducedMotion } from '@core/motion/reducedMotion';
import { hasFinePointer } from '@core/utils/media';
import { readOverride, type DeviceSignals, type QualityTier } from './quality';

interface NavigatorExtras {
  deviceMemory?: number;
  connection?: { saveData?: boolean };
}

export function probeWebGL2(doc: Document = document): { webgl2: boolean; gpu?: string } {
  try {
    // Ask as the engine does: a laptop with two graphics chips may answer with the slow one otherwise.
    const gl = doc
      .createElement('canvas')
      .getContext('webgl2', { powerPreference: 'high-performance' });
    if (!gl) return { webgl2: false };
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    const gpu = String(gl.getParameter(dbg ? dbg.UNMASKED_RENDERER_WEBGL : gl.RENDERER) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return { webgl2: true, gpu };
  } catch {
    return { webgl2: false };
  }
}

export function readSignals(): DeviceSignals {
  const nav = navigator as Navigator & NavigatorExtras;
  return {
    ...probeWebGL2(),
    cores: nav.hardwareConcurrency || undefined,
    memory: nav.deviceMemory,
    saveData: nav.connection?.saveData ?? false,
    reducedMotion: prefersReducedMotion(),
    touch: !hasFinePointer(),
  };
}

/** The `?quality=` / localStorage override for this page (localStorage access itself may throw). */
export function readBrowserOverride(): QualityTier | null {
  let storage: Storage | null;
  try {
    storage = window.localStorage;
  } catch {
    storage = null;
  }
  return readOverride(location.search, storage);
}
