/**
 * Engine: renderer, the single animation loop, resize, pauses (tab hidden, canvas covered) and
 * disposal.
 * Everything GPU-side created anywhere in the scene is released by `dispose()`: objects in the
 * scene graph are traversed; anything outside it (render targets, composers) must be `track()`ed.
 */
import {
  ACESFilmicToneMapping,
  PerspectiveCamera,
  SRGBColorSpace,
  Scene,
  Texture,
  WebGLRenderer,
  type Material,
  type Object3D,
  type WebGLRendererParameters,
} from 'three';
import { createCoverWatch } from './coverWatch';

export type PauseReason =
  'hidden' | 'manual' | 'context-lost' | 'offscreen' | 'tier-off' | 'compiling';
export type FrameCallback = (dt: number, elapsed: number) => void;

/** Longest step fed to updates: after a stall (tab switch, GC) motion resumes instead of jumping. */
export const MAX_DELTA = 1 / 20;

export interface Disposable {
  dispose(): void;
}

export interface EngineOptions {
  antialias: boolean;
  maxDpr: number;
  /** Injected in tests (no WebGL in jsdom). */
  createRenderer?: (params: WebGLRendererParameters) => WebGLRenderer;
  onContextLost?: () => void;
  onContextRestored?: () => void;
}

export interface DisposeReport {
  /** `renderer.info.memory` after everything was released: anything non-zero is a leak. */
  geometries: number;
  textures: number;
}

export interface Engine {
  readonly renderer: WebGLRenderer;
  readonly scene: Scene;
  readonly camera: PerspectiveCamera;
  /** Per-frame update (runs before render). Returns an unsubscribe. */
  onFrame(cb: FrameCallback): () => void;
  onResize(cb: (width: number, height: number) => void): () => void;
  /** Replace the render step (post-processing). `null` restores the plain render. */
  setRenderer(fn: ((dt: number) => void) | null): void;
  setMaxDpr(dpr: number): void;
  size(): { width: number; height: number };
  pause(reason: PauseReason): void;
  resume(reason: PauseReason): void;
  isRunning(): boolean;
  /** Register a resource outside the scene graph so dispose releases it. */
  track<T extends Disposable>(resource: T): T;
  dispose(): DisposeReport;
}

export function createEngine(canvas: HTMLCanvasElement, opts: EngineOptions): Engine {
  const params: WebGLRendererParameters = {
    canvas,
    antialias: opts.antialias,
    alpha: false,
    powerPreference: 'high-performance',
  };
  const renderer = opts.createRenderer?.(params) ?? new WebGLRenderer(params);
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = ACESFilmicToneMapping;
  // Post-processing renders several times per frame; count the whole frame, not the last pass.
  renderer.info.autoReset = false;

  const scene = new Scene();
  const camera = new PerspectiveCamera(50, 1, 0.1, 2000);
  const frameCbs = new Set<FrameCallback>();
  const resizeCbs = new Set<(w: number, h: number) => void>();
  const tracked = new Set<Disposable>();
  const pauses = new Set<PauseReason>();
  const cleanups: Array<() => void> = [];
  let renderFn: ((dt: number) => void) | null = null;
  let maxDpr = opts.maxDpr;
  let width = 1;
  let height = 1;
  let last = -1;
  let elapsed = 0;
  let looping = false;
  let disposed = false;

  const listen = (
    target: EventTarget,
    type: string,
    fn: EventListener,
    o?: AddEventListenerOptions,
  ) => {
    target.addEventListener(type, fn, o);
    cleanups.push(() => target.removeEventListener(type, fn, o));
  };

  const tick = (time: number) => {
    const dt = last < 0 ? 0 : Math.min((time - last) / 1000, MAX_DELTA);
    last = time;
    elapsed += dt;
    renderer.info.reset();
    for (const cb of frameCbs) cb(dt, elapsed);
    if (renderFn) renderFn(dt);
    else renderer.render(scene, camera);
  };

  const sync = () => {
    const shouldRun = !disposed && pauses.size === 0;
    if (shouldRun === looping) return;
    looping = shouldRun;
    last = -1; // the first frame after a pause gets dt = 0
    renderer.setAnimationLoop(shouldRun ? tick : null);
  };

  const applySize = (w: number, h: number) => {
    width = Math.max(1, Math.round(w));
    height = Math.max(1, Math.round(h));
    const dpr = typeof devicePixelRatio === 'number' ? devicePixelRatio : 1;
    renderer.setPixelRatio(Math.min(dpr, maxDpr));
    renderer.setSize(width, height, false); // CSS owns the canvas box
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    for (const cb of resizeCbs) cb(width, height);
  };
  const measure = () =>
    applySize(canvas.clientWidth || innerWidth, canvas.clientHeight || innerHeight);

  if (typeof ResizeObserver === 'function') {
    const ro = new ResizeObserver((entries) => {
      const box = entries[0]?.contentRect;
      if (box) applySize(box.width, box.height);
    });
    ro.observe(canvas);
    cleanups.push(() => ro.disconnect());
  } else {
    listen(window, 'resize', measure);
  }
  measure();

  const onVisibility = () => (document.hidden ? engine.pause('hidden') : engine.resume('hidden'));
  listen(document, 'visibilitychange', onVisibility);
  // Nothing of the canvas is visible under a full-screen opaque menu or sheet (coverWatch.ts).
  const covers = createCoverWatch(canvas, (on) =>
    on ? engine.pause('offscreen') : engine.resume('offscreen'),
  );
  cleanups.push(covers.dispose);

  listen(canvas, 'webglcontextlost', (e) => {
    e.preventDefault(); // allows the browser to restore the context
    engine.pause('context-lost');
    opts.onContextLost?.();
  });
  listen(canvas, 'webglcontextrestored', () => {
    engine.resume('context-lost');
    opts.onContextRestored?.();
  });

  const engine: Engine = {
    renderer,
    scene,
    camera,
    onFrame(cb) {
      frameCbs.add(cb);
      return () => frameCbs.delete(cb);
    },
    onResize(cb) {
      resizeCbs.add(cb);
      cb(width, height);
      return () => resizeCbs.delete(cb);
    },
    setRenderer(fn) {
      renderFn = fn;
    },
    setMaxDpr(dpr) {
      maxDpr = dpr;
      applySize(width, height);
    },
    size: () => ({ width, height }),
    pause(reason) {
      pauses.add(reason);
      sync();
    },
    resume(reason) {
      pauses.delete(reason);
      sync();
    },
    isRunning: () => looping,
    track(resource) {
      tracked.add(resource);
      return resource;
    },
    dispose() {
      if (disposed) return { geometries: 0, textures: 0 };
      disposed = true;
      sync();
      for (const fn of cleanups.splice(0)) fn();
      frameCbs.clear();
      resizeCbs.clear();
      disposeObject(scene);
      for (const t of [scene.background, scene.environment]) if (t instanceof Texture) t.dispose();
      for (const r of tracked) r.dispose();
      tracked.clear();
      scene.clear();
      renderer.renderLists.dispose();
      // three's renderer also frees its own internals here (e.g. the shared DFG LUT texture).
      renderer.dispose();
      const { geometries, textures } = renderer.info.memory;
      return { geometries, textures };
    },
  };

  if (typeof document !== 'undefined' && document.hidden) pauses.add('hidden');
  sync();
  return engine;
}

/** Dispose geometries, materials and every texture a material references, for a whole subtree. */
export function disposeObject(root: Object3D): void {
  root.traverse((obj) => {
    const mesh = obj as Object3D & { geometry?: Disposable; material?: Material | Material[] };
    mesh.geometry?.dispose();
    const mats = Array.isArray(mesh.material)
      ? mesh.material
      : mesh.material
        ? [mesh.material]
        : [];
    for (const mat of mats) disposeMaterial(mat);
  });
}

export function disposeMaterial(mat: Material): void {
  for (const value of Object.values(mat)) {
    if (value instanceof Texture) value.dispose();
  }
  // ShaderMaterial uniforms may hold textures too.
  const uniforms = (mat as Material & { uniforms?: Record<string, { value: unknown }> }).uniforms;
  if (uniforms) {
    for (const u of Object.values(uniforms)) if (u?.value instanceof Texture) u.value.dispose();
  }
  mat.dispose();
}
