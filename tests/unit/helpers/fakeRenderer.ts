/**
 * A stand-in for THREE.WebGLRenderer (jsdom has no WebGL). It counts live geometries and
 * textures the way three does: a resource is "on the GPU" once rendered, and leaves when its
 * `dispose` event fires. That lets tests prove dispose() releases everything.
 */
import type { BufferGeometry, Object3D, Texture, WebGLRenderer } from 'three';
import { vi } from 'vitest';

export interface FakeRenderer {
  renderer: WebGLRenderer;
  /** Simulate a render: upload every geometry/texture reachable from `root`. */
  upload(root: Object3D): void;
  loop: () => ((t: number) => void) | null;
  live: { geometries: Set<BufferGeometry>; textures: Set<Texture> };
}

export function createFakeRenderer(): FakeRenderer {
  const live = { geometries: new Set<BufferGeometry>(), textures: new Set<Texture>() };
  let loopFn: ((t: number) => void) | null = null;
  const info = {
    memory: {
      get geometries() {
        return live.geometries.size;
      },
      get textures() {
        return live.textures.size;
      },
    },
    render: { calls: 0, triangles: 0, frame: 0 },
    programs: [],
    autoReset: true,
    reset: vi.fn(),
  };
  const track = <T extends BufferGeometry | Texture>(set: Set<T>, res: T) => {
    if (set.has(res)) return;
    set.add(res);
    res.addEventListener('dispose', () => set.delete(res));
  };
  const upload = (root: Object3D) => {
    root.traverse((o) => {
      const m = o as Object3D & { geometry?: BufferGeometry; material?: object | object[] };
      if (m.geometry) track(live.geometries, m.geometry);
      const mats = Array.isArray(m.material) ? m.material : m.material ? [m.material] : [];
      for (const mat of mats)
        for (const v of Object.values(mat))
          if (v && (v as Texture).isTexture) track(live.textures, v as Texture);
    });
  };
  const renderer = {
    info,
    outputColorSpace: '',
    toneMapping: 0,
    toneMappingExposure: 1,
    setPixelRatio: vi.fn(),
    setSize: vi.fn(),
    getPixelRatio: () => 1,
    getSize: (v: { set(x: number, y: number): unknown }) => v.set(800, 600),
    getRenderTarget: () => null,
    setRenderTarget: vi.fn(),
    setAnimationLoop: vi.fn((fn: ((t: number) => void) | null) => (loopFn = fn)),
    render: vi.fn((scene: Object3D) => upload(scene)),
    compileAsync: vi.fn(() => Promise.resolve()),
    initTexture: vi.fn(),
    renderLists: { dispose: vi.fn() },
    dispose: vi.fn(),
  };
  // reason: a structural fake; only the members the engine touches exist.
  return { renderer: renderer as unknown as WebGLRenderer, upload, loop: () => loopFn, live };
}
