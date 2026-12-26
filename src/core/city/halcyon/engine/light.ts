import { DirectionalLight, type PerspectiveCamera, type Scene } from 'three/webgpu';
import { CSMShadowNode } from 'three/addons/csm/CSMShadowNode.js';
import type { Mood } from './moods';
import type { SunMap } from './sunmap';
import { T } from './tsl';
const { mix, smoothstep, positionWorld, normalWorldGeometry, cameraPosition } = T;
/** One sun (or moon). Cascades follow the camera and snap to whole shadow texels, so edges never crawl. */
export class Sun {
  readonly light = new DirectionalLight(0xffffff, 1);
  private csm: CSMShadowNode;
  constructor(scene: Scene, map: SunMap, size = 2048, cascades = 3, far = 540) {
    const l = this.light;
    const s = l.shadow;
    l.castShadow = true;
    s.mapSize.set(size, size);
    s.camera.near = 1;
    s.camera.far = 4200;
    s.bias = -0.0004;
    s.normalBias = 0.35;
    s.radius = 2.2;
    this.csm = new CSMShadowNode(l, {
      cascades,
      maxFar: far,
      mode: 'custom',
      lightMargin: 1400,
      customSplitsCallback: (_n: number, _a: number, f: number, out: number[]) => {
        [45, 165, f].slice(-cascades).forEach((d) => out.push(d / f));
      },
    } as never);
    // past the last cascade the city-wide sun map takes over
    const d = positionWorld.sub(cameraPosition).length();
    const far2 = map.at(positionWorld.add(normalWorldGeometry.mul(5)));
    (s as unknown as { shadowNode: unknown }).shadowNode = T.nodeObject!(this.csm).mul(
      mix(1, far2, smoothstep(far * 0.82, far * 0.98, d)),
    );
    scene.add(l, l.target);
  }
  set(m: Mood): void {
    const d = m.sunDir;
    const k = 1000 / Math.hypot(...d);
    this.light.position.set(d[0] * k, d[1] * k, d[2] * k);
    this.light.target.position.set(0, 0, 0);
    this.light.color.setRGB(...m.sun);
    this.light.intensity = m.sunPower;
  }
  /** After the sun has moved, all shadow maps are drawn at once for a few frames. */
  moved(): void {
    this.fresh = 8;
  }
  private fresh = 0;
  /** Call after the lens or window size changes. */
  resize(_c: PerspectiveCamera): void {
    this.csm.updateFrustums();
  }
  /** Far shadow maps change slowly, so they take turns: near one every frame, middle every second, far every fourth. */
  beat(frame: number): void {
    const L = (
      this.csm as unknown as { lights: { shadow: { autoUpdate: boolean; needsUpdate: boolean } }[] }
    ).lights;
    // a phone has one cascade, and draws it every second frame
    const turns =
      L.length > 1
        ? ([
            [1, 2],
            [2, 4],
          ] as const)
        : ([[0, 2]] as const);
    for (const [i, every] of turns) {
      const s = L[i]?.shadow;
      if (!s) continue;
      s.autoUpdate = frame < 8 || this.fresh > 0;
      if (frame % every === Math.max(0, i - 1)) s.needsUpdate = true;
    }
    if (this.fresh > 0) this.fresh--;
  }
  dispose(): void {
    this.csm.dispose();
    this.light.dispose();
    this.light.removeFromParent();
  }
}
