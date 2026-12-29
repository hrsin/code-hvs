import type { BundleGroup, Camera, WebGPURenderer } from 'three/webgpu';
import { type Budget } from './ahead';

interface Bundle {
  bundleGroup: BundleGroup;
  camera: Camera;
  renderList: { opaque: unknown[]; transparent: unknown[] };
}
interface Internals {
  _renderBundle(b: Bundle, scene: object, lights: object): void;
  _bundles: { get(g: object, c: object, ctx: unknown): object };
  _bundleNeedsUpdate(g: object, data: object): boolean;
  _currentRenderContext: unknown;
}
interface Backend {
  isWebGPUBackend?: boolean;
  get(o: unknown): object;
  addBundle(context: unknown, bundle: { bundleGroup: BundleGroup }): void;
}

/**
 * Records groups without drawing them.
 *
 * three.js 0.188 keeps one recording for each group, camera and render context (RenderBundles.js), and every shadow
 * cascade has a camera of its own. So a group is only ready once the lens and each cascade have recorded it, each inside
 * its own pass. A quiet group therefore goes through the ordinary frame like any other, visible to every pass, which
 * records it and makes its buffers; but its recording is never run, so nothing of it is seen and it casts no shadow.
 * Check `_renderBundle` and `project` (StandardDrawingPipeline.js) when three.js is updated.
 */
export class Quiet {
  private groups = new Set<BundleGroup>();
  /** Those that some pass of this frame still had to record, whether or not there was room for it. */
  readonly wanting = new Set<BundleGroup>();
  constructor(r: WebGPURenderer, budget: Budget) {
    const b = r.backend as unknown as Backend;
    const q = r as unknown as Internals;
    const add = b.addBundle.bind(b);
    b.addBundle = (context, bundle) => {
      if (!this.groups.has(bundle.bundleGroup)) add(context, bundle);
    };
    const full = q._renderBundle.bind(r);
    q._renderBundle = (bundle, scene, lights) => {
      const g = bundle.bundleGroup;
      if (this.groups.has(g)) {
        const data = b.get(q._bundles.get(g, bundle.camera, q._currentRenderContext));
        if (!q._bundleNeedsUpdate(g, data)) return;
        this.wanting.add(g);
        const { opaque, transparent } = bundle.renderList;
        // left undone, it stays out of date and is asked for again the next time this pass is drawn
        budget.spend(opaque.length + transparent.length, () => full(bundle, scene, lights));
        return;
      }
      full(bundle, scene, lights);
    };
  }
  /** Until `clear`, these are recorded and not drawn. */
  set(groups: Iterable<BundleGroup>): void {
    this.clear();
    for (const g of groups) this.groups.add(g);
  }
  clear(): void {
    this.groups.clear();
    this.wanting.clear();
  }
}
