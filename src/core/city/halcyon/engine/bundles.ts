import type { BundleGroup, Object3D, WebGPURenderer } from 'three/webgpu';
interface PassData {
  currentPass?: { executeBundles?(b: unknown[]): void };
  currentSets: unknown;
}
interface Backend {
  isWebGPUBackend?: boolean;
  get(o: unknown): PassData & { bundleGPU?: unknown };
  addBundle(context: unknown, bundle: unknown): void;
}

/**
 * three.js 0.188 collects render bundles and runs them when the pass ends, after everything else. Recorded buildings were
 * therefore painted over steam, lamp glows and canopy glass, which leave no depth behind to protect them. This runs each bundle where it was asked for.
 * Check whether it is still needed whenever three.js is updated: `addBundle` in WebGPUBackend.js.
 */
export function runBundlesInOrder(r: WebGPURenderer): void {
  const b = r.backend as unknown as Backend;
  if (!b.isWebGPUBackend) return;
  const later = b.addBundle.bind(b);
  b.addBundle = (context, bundle) => {
    const data = b.get(context);
    const gpu = b.get(bundle).bundleGPU;
    if (!gpu || !data.currentPass?.executeBundles) {
      later(context, bundle);
      return;
    }
    data.currentPass.executeBundles([gpu]);
    // running a bundle clears the pass's pipeline and buffers, so the backend must not think they are still set
    data.currentSets = { attributes: {}, bindingGroups: [], pipeline: null, index: null };
  };
}

interface RenderObject {
  material: { uuid: string };
  /** The shader it is drawn with. One material has several if its meshes differ in what they carry. */
  getNodeBuilderState(): object;
}
interface BundleData {
  renderObjects?: RenderObject[];
  version?: number;
  /** Frames replayed since it was recorded, until it is trimmed; -1 after that. */
  seen?: number;
}
interface Internals {
  _renderBundle(b: { bundleGroup: object; camera: object }, scene: object, lights: object): void;
  _bundles: { get(g: object, c: object, ctx: unknown): object };
  _bundleNeedsUpdate(g: object, data: object): boolean;
  _currentRenderContext: unknown;
}

function onePerShader(list: readonly RenderObject[]): RenderObject[] {
  const known = new Map<object, Set<string>>();
  return list.filter((o) => {
    const shader = o.getNodeBuilderState();
    const of = known.get(shader) ?? new Set<string>();
    known.set(shader, of);
    return !of.has(o.material.uuid) && of.add(o.material.uuid);
  });
}

/**
 * A replayed bundle still walks through every object in it to refresh uniforms: about 25 microseconds each, which was most of the
 * skyline's processor time. Nothing in our bundles moves, and what does change (camera, fog, time) sits in buffers shared per material,
 * so refreshing one object of each material is enough, or one for each shader where a material has several. Bundles are left alone for a few frames first, while their shaders settle,
 * and again after every new recording: three.js fills the same list anew, and it would otherwise stay whole for good.
 */
export function refreshBundlesLightly(r: WebGPURenderer): void {
  const b = r.backend as unknown as Backend;
  const q = r as unknown as Internals;
  if (!b.isWebGPUBackend) return;
  const full = q._renderBundle.bind(r);
  q._renderBundle = (bundle, scene, lights) => {
    const { bundleGroup: group, camera } = bundle;
    const data = b.get(
      q._bundles.get(group, camera, q._currentRenderContext),
    ) as unknown as BundleData;
    const list = data.renderObjects;
    if (q._bundleNeedsUpdate(group, data)) {
      data.seen = 0;
    } else if (list && data.seen !== -1) {
      data.seen = (data.seen ?? 0) + 1;
      if (data.seen > 6) {
        data.renderObjects = onePerShader(list);
        data.seen = -1;
      }
    }
    full(bundle, scene, lights);
  };
}

/** Every recorded group in a scene. After a shared texture changes each must be recorded again, a few to a frame, so that nothing stutters. */
export function bundlesOf(root: Object3D): BundleGroup[] {
  const out: BundleGroup[] = [];
  root.traverse((o) => {
    if ((o as BundleGroup).isBundleGroup) out.push(o as BundleGroup);
  });
  return out;
}
