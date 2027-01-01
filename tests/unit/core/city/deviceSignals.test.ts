// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { probeWebGL2, readBrowserOverride, readSignals } from '@core/city/deviceSignals';
import { QUALITY_STORAGE_KEY } from '@core/city/quality';

const UNMASKED = 0x9246;
const RENDERER = 0x1f01;

/** A document whose canvases return `gl` (or throw) from getContext('webgl2'). */
function docWith(gl: unknown | (() => never)): Document {
  return {
    createElement: () => ({
      getContext: typeof gl === 'function' ? gl : () => gl,
    }),
  } as unknown as Document;
}

function fakeGl({ debug }: { debug: boolean }) {
  const loseContext = vi.fn();
  const gl = {
    RENDERER,
    getExtension: vi.fn((name: string) => {
      if (name === 'WEBGL_debug_renderer_info')
        return debug ? { UNMASKED_RENDERER_WEBGL: UNMASKED } : null;
      if (name === 'WEBGL_lose_context') return { loseContext };
      return null;
    }),
    getParameter: vi.fn((p: number) => (p === UNMASKED ? 'Real GPU 3000' : 'WebKit WebGL')),
  };
  return { gl, loseContext };
}

function stubMedia({ reduced = false, fine = true } = {}) {
  vi.stubGlobal(
    'matchMedia',
    vi.fn((q: string) => ({
      matches: q.includes('reduced-motion') ? reduced : q.includes('pointer: fine') ? fine : false,
      addEventListener: () => {},
      removeEventListener: () => {},
    })),
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  localStorage.clear();
  history.replaceState(null, '', '/');
});

describe('probeWebGL2', () => {
  it('reports the unmasked renderer and releases the probe context at once', () => {
    const { gl, loseContext } = fakeGl({ debug: true });
    expect(probeWebGL2(docWith(gl))).toEqual({ webgl2: true, gpu: 'Real GPU 3000' });
    expect(loseContext).toHaveBeenCalledOnce();
  });

  it('falls back to the masked RENDERER string without the debug extension', () => {
    const { gl } = fakeGl({ debug: false });
    expect(probeWebGL2(docWith(gl))).toEqual({ webgl2: true, gpu: 'WebKit WebGL' });
  });

  it('is false without a context, and when getContext throws', () => {
    expect(probeWebGL2(docWith(null))).toEqual({ webgl2: false });
    const boom = () => {
      throw new Error('blocked');
    };
    expect(probeWebGL2(docWith(boom as () => never))).toEqual({ webgl2: false });
  });
});

describe('readSignals', () => {
  it('collects cores, memory, save-data, reduced motion and touch from the browser', () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    stubMedia({ reduced: true, fine: false });
    vi.spyOn(navigator, 'hardwareConcurrency', 'get').mockReturnValue(8);
    Object.defineProperty(navigator, 'deviceMemory', { value: 4, configurable: true });
    Object.defineProperty(navigator, 'connection', {
      value: { saveData: true },
      configurable: true,
    });
    try {
      expect(readSignals()).toEqual({
        webgl2: false,
        cores: 8,
        memory: 4,
        saveData: true,
        reducedMotion: true,
        touch: true,
      });
    } finally {
      delete (navigator as unknown as Record<string, unknown>).deviceMemory;
      delete (navigator as unknown as Record<string, unknown>).connection;
    }
  });

  it('leaves unknown values undefined and defaults save-data off (Safari, Firefox)', () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    stubMedia();
    vi.spyOn(navigator, 'hardwareConcurrency', 'get').mockReturnValue(0);
    const s = readSignals();
    expect(s.cores).toBeUndefined();
    expect(s.memory).toBeUndefined();
    expect(s.saveData).toBe(false);
    expect(s.touch).toBe(false);
    expect(s.reducedMotion).toBe(false);
  });
});

describe('readBrowserOverride', () => {
  it('takes ?quality= from the page URL and remembers it', () => {
    history.replaceState(null, '', '/?quality=low');
    expect(readBrowserOverride()).toBe('low');
    expect(localStorage.getItem(QUALITY_STORAGE_KEY)).toBe('low');
    history.replaceState(null, '', '/');
    expect(readBrowserOverride()).toBe('low');
  });

  it('still honours the URL when localStorage access throws (blocked storage)', () => {
    vi.spyOn(window, 'localStorage', 'get').mockImplementation(() => {
      throw new DOMException('denied', 'SecurityError');
    });
    history.replaceState(null, '', '/?quality=high');
    expect(readBrowserOverride()).toBe('high');
    history.replaceState(null, '', '/');
    expect(readBrowserOverride()).toBeNull();
  });
});
