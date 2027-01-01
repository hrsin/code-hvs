import { Mesh, type MeshBasicNodeMaterial } from 'three/webgpu';
import type { Sky } from '../engine/sky';
import { backdropMaterial } from './backdrop-material';
import { raise, type Range, type Swell } from './backdrop-ridges';
import { Sheet } from './backdrop-sheet';
import { greatDam, highViaduct, skyMast, sunriseArch, terracedMount } from './backdrop-works';

/** Low behind the Herald, whom every stop of the page looks at, and open in the west, where the canal comes from. */
const SHAPE: readonly Swell[] = [
  [6, 13, 0.42],
  [268, 7, 0.3],
  [173, 11, 0.5],
];

// from the farthest, which is hardly more than a change in the sky, to the dark hills behind the last towers
const FAR: Range = {
  reach: 26000,
  deep: 5000,
  high: 4300,
  grain: 3400,
  depth: 0.34,
  steps: 480,
  rows: 1,
  seed: 3,
};
const MAIN: Range = {
  reach: 18500,
  deep: 4200,
  high: 2700,
  grain: 2700,
  depth: 0.56,
  steps: 540,
  rows: 3,
  seed: 11,
};
const HILLS: Range = {
  reach: 12600,
  deep: 2600,
  high: 1250,
  grain: 1900,
  depth: 0.78,
  steps: 600,
  rows: 2,
  seed: 23,
};

/**
 * The world beyond the city: three ranges of mountains and five works of giants among them, twelve to twenty-six
 * kilometres away. One mesh in one drawing, painted over the sky from back to front.
 */
export class Backdrop {
  readonly mesh: Mesh;
  constructor(sky: Sky) {
    const s = new Sheet();
    raise(s, FAR, [...SHAPE, [-31, 12, 0.6]]);
    sunriseArch(s);
    raise(s, MAIN, [...SHAPE, [-31, 9, 0.45], [35, 7, 0.55], [75, 11, 0.6]]);
    skyMast(s);
    highViaduct(s);
    terracedMount(s);
    greatDam(s);
    raise(s, HILLS, [...SHAPE, [-31, 14, 0.5], [35, 9, 0.5], [75, 13, 0.35], [268, 6, 0.3]]);
    this.mesh = new Mesh(s.geometry(), backdropMaterial(sky));
    this.mesh.name = 'backdrop';
    // straight after the sky, and before every light and window that is drawn over both
    this.mesh.renderOrder = sky.dome.renderOrder + 1;
    this.mesh.frustumCulled = false;
  }
  dispose(): void {
    this.mesh.geometry.dispose();
    (this.mesh.material as MeshBasicNodeMaterial).dispose();
    this.mesh.removeFromParent();
  }
}
