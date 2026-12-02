/**
 * Asset loader (Brief §7.1, §8.1): glTF (+ Meshopt, Draco), KTX2 and plain textures through one
 * `LoadingManager`, with a **weighted, byte-level, monotonic** progress that also counts the
 * shader compile (`renderer.compileAsync`), so the boot sequence shows real progress.
 * Draco and Basis decoders are self-hosted: three's loaders reference them with
 * `new URL(…, import.meta.url)`, so the bundler emits content-hashed same-origin copies that
 * are fetched only when a compressed asset needs them. `decoderPath` overrides that location.
 */
import {
  LoadingManager,
  TextureLoader,
  type Camera,
  type Object3D,
  type Texture,
  type WebGLRenderer,
} from 'three';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { KTX2Loader } from 'three/examples/jsm/loaders/KTX2Loader.js';

/** Share of the bar for downloads vs. shader compile. */
export const PROGRESS_WEIGHTS = { assets: 0.85, compile: 0.15 } as const;

export interface ProgressItem {
  /** 0–1 for this item (bytes when the server sends a length; else 0 until done). */
  fraction: number;
  /** Relative size; use the expected kilobytes. */
  weight: number;
}

/** Pure: combine item fractions and the compile fraction into one 0–1 value. */
export function weightedProgress(items: Iterable<ProgressItem>, compile: number): number {
  let total = 0;
  let done = 0;
  for (const { fraction, weight } of items) {
    const w = Math.max(0, weight);
    total += w;
    done += w * Math.min(1, Math.max(0, fraction));
  }
  const assets = total > 0 ? done / total : 1;
  const c = Math.min(1, Math.max(0, compile));
  return PROGRESS_WEIGHTS.assets * assets + PROGRESS_WEIGHTS.compile * c;
}

export interface AssetLoader {
  gltf(url: string, weight?: number): Promise<GLTF>;
  texture(url: string, weight?: number): Promise<Texture>;
  ktx2(url: string, weight?: number): Promise<Texture>;
  /** Resolves when every requested asset has loaded or failed. */
  settled(): Promise<void>;
  /** Compile every material in `scene` off the main thread where supported. */
  compile(scene: Object3D, camera: Camera): Promise<void>;
  progress(): number;
  dispose(): void;
}

export interface AssetLoaderOptions {
  decoderPath?: string;
  onProgress?: (value: number) => void;
  onError?: (url: string, cause: unknown) => void;
}

type OnBytes = (e: ProgressEvent) => void;

export function createAssetLoader(
  renderer: WebGLRenderer,
  opts: AssetLoaderOptions = {},
): AssetLoader {
  const decoderPath = opts.decoderPath?.replace(/\/?$/, '/');
  const manager = new LoadingManager();
  const items = new Map<string, ProgressItem>();
  const pending = new Set<Promise<unknown>>();
  let compileFraction = 0;
  let last = 0;
  let draco: DRACOLoader | null = null;
  let ktx2: KTX2Loader | null = null;
  let gltfLoader: GLTFLoader | null = null;
  let disposed = false;

  const report = () => {
    const v = weightedProgress(items.values(), compileFraction);
    if (v <= last || disposed) return; // monotonic: never walk the bar backwards
    last = v;
    opts.onProgress?.(v);
  };

  const getKtx2 = () => {
    if (!ktx2) {
      ktx2 = new KTX2Loader(manager);
      if (decoderPath) ktx2.setTranscoderPath(`${decoderPath}basis/`);
      ktx2.detectSupport(renderer);
    }
    return ktx2;
  };
  const getGltf = () => {
    if (!gltfLoader) {
      draco = new DRACOLoader(manager);
      if (decoderPath) draco.setDecoderPath(`${decoderPath}draco/`);
      gltfLoader = new GLTFLoader(manager)
        .setDRACOLoader(draco)
        .setKTX2Loader(getKtx2())
        .setMeshoptDecoder(MeshoptDecoder);
    }
    return gltfLoader;
  };

  function track<T>(
    url: string,
    weight: number,
    start: (onBytes: OnBytes) => Promise<T>,
  ): Promise<T> {
    const item: ProgressItem = { fraction: 0, weight };
    items.set(`${url}#${items.size}`, item);
    report();
    const onBytes: OnBytes = (e) => {
      if (e.lengthComputable && e.total > 0) item.fraction = Math.min(0.99, e.loaded / e.total);
      report();
    };
    const finish = () => {
      item.fraction = 1;
      report();
    };
    const p = start(onBytes).then(
      (value) => {
        finish();
        return value;
      },
      (cause: unknown) => {
        finish(); // a failed asset must not stall the bar
        opts.onError?.(url, cause);
        throw cause;
      },
    );
    const settledP = p.catch(() => {});
    pending.add(settledP);
    void settledP.then(() => pending.delete(settledP));
    return p;
  }

  return {
    gltf: (url, weight = 1) => track(url, weight, (on) => getGltf().loadAsync(url, on)),
    texture: (url, weight = 1) =>
      track(url, weight, (on) => new TextureLoader(manager).loadAsync(url, on)),
    ktx2: (url, weight = 1) => track(url, weight, (on) => getKtx2().loadAsync(url, on)),
    async settled() {
      while (pending.size > 0) await Promise.all([...pending]);
    },
    async compile(scene, camera) {
      try {
        await renderer.compileAsync(scene, camera);
      } catch {
        // Compile errors surface on the first render; the bar must still finish.
      }
      compileFraction = 1;
      report();
    },
    progress: () => last,
    dispose() {
      disposed = true;
      draco?.dispose();
      ktx2?.dispose();
      items.clear();
      pending.clear();
    },
  };
}
