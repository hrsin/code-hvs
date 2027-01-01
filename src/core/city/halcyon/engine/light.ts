import { DirectionalLight, type PerspectiveCamera, type Scene } from 'three/webgpu';
import { CSMShadowNode } from 'three/addons/csm/CSMShadowNode.js';
import type { Mood } from './moods';
import type { SunMap } from './sunmap';
import { U } from './air';
import { T, type N } from './tsl';
const {
  Fn,
  mix,
  max,
  dot,
  normalize,
  smoothstep,
  positionWorld,
  normalWorld,
  normalWorldGeometry,
  cameraPosition,
  roughness,
  metalness,
} = T;
/** The brightest the sun's own image may be in a metal wall, in scene units: by day, and at dusk, when a blaze of it suits the hour. */
const GLARE = [2.6, 8] as const;
/**
 * A whole tower of satin metal facing the sun at the one right angle would be a white hole in the picture. This works out how bright
 * the sun's image is there, as the shading will, and turns the sun down just enough: glints stay, blinding faces do not.
 */
const glare = Fn((): N => {
  const v = normalize(cameraPosition.sub(positionWorld));
  const h = normalize(v.add(U.sunDir));
  const nh = max(dot(normalWorld, h), 0).toVar();
  const a2 = max(roughness, 0.05).pow(4).toVar();
  const q = nh.mul(nh).mul(a2.sub(1)).add(1);
  const image = a2
    .div(q.mul(q).mul(Math.PI))
    .mul(mix(10, 4.5, U.lamps.min(1)))
    .mul(0.13);
  const most = mix(...GLARE, U.lamps.min(1)).toVar();
  return mix(1, most.div(image.add(most)), smoothstep(0.3, 0.7, metalness));
});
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
      mix(1, far2, smoothstep(far * 0.82, far * 0.98, d)).mul(glare()),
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
