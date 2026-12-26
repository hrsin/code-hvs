import {
  HalfFloatType,
  LinearFilter,
  MeshBasicNodeMaterial,
  NodeMaterial,
  OrthographicCamera,
  QuadMesh,
  RenderTarget,
  Vector2,
  type Object3D,
  type Scene,
  type WebGPURenderer,
} from 'three/webgpu';
import { T, type N } from './tsl';
import { U } from './air';
const {
  Fn,
  vec2,
  vec4,
  float,
  uv,
  texture,
  uniform,
  Loop,
  max,
  min,
  mix,
  smoothstep,
  positionWorld,
  length,
  int,
  exp,
  dot,
} = T;

/** Metres across the square of city the map covers, and its low corner in x and z. */
const SIZE = 3200;
const LOW = new Vector2(-1600, -2700);

/**
 * Where the sun reaches, for the whole city, in one small picture.
 *
 * The city is mostly upright, so for every spot on the ground there is one height above which the sun is visible.
 * A picture taken from straight above gives roof heights; a second pass walks from each spot towards the sun and keeps the
 * highest roof line in the way. After that, "is this point in sunlight?" is a single texture read, cheap enough to ask
 * many times along each view ray. That gives light shafts between towers, and shadows far beyond the shadow maps.
 */
export class SunMap {
  private roofs: RenderTarget;
  private edge: RenderTarget;
  private cam = new OrthographicCamera(-SIZE / 2, SIZE / 2, SIZE / 2, -SIZE / 2, 1, 1600);
  private height = new MeshBasicNodeMaterial({ fog: false });
  private quad: QuadMesh;
  private low = uniform(LOW);

  constructor(
    private r: WebGPURenderer,
    res = 1280,
  ) {
    const make = (depthBuffer: boolean) =>
      new RenderTarget(res, res, {
        type: HalfFloatType,
        depthBuffer,
        minFilter: LinearFilter,
        magFilter: LinearFilter,
      });
    this.roofs = make(true);
    this.edge = make(false);
    this.cam.position.set(LOW.x + SIZE / 2, 1400, LOW.y + SIZE / 2);
    this.cam.up.set(0, 0, -1);
    this.cam.lookAt(this.cam.position.x, 0, this.cam.position.z);
    this.height.colorNode = vec4(positionWorld.y, 0, 0, 1);
    const m = new NodeMaterial();
    m.depthTest = m.depthWrite = false;
    m.fragmentNode = Fn(() => {
      const flat = max(length(U.sunDir.xz), 1e-3);
      const dir = U.sunDir.xz.div(flat);
      const rise = U.sunDir.y.div(flat);
      const top = float(-50).toVar();
      Loop({ start: int(0), end: int(200), type: 'int' }, ({ i }: N) => {
        const s = float(i).mul(11).add(7);
        top.assign(
          max(
            top,
            texture(this.roofs.texture, uv().add(dir.mul(s).div(SIZE)))
              .level(0)
              .r.sub(s.mul(rise)),
          ),
        );
      });
      return vec4(top, 0, 0, 1);
    })();
    this.quad = new QuadMesh(m);
  }

  /** Photographs the roofs. Call once the city stands; `hide` lists what must not cast (sky, cars, sprites). This is the first time
   * the city is drawn, so it is also when all of it goes to the graphics card, some fifty megabytes: sent at once, the page stood still for a quarter
   * of a second. So the contents of `groups` are drawn in slices, one over the other, with a `rest` after each in which the card can catch up. */
  async capture(
    scene: Scene,
    hide: readonly Object3D[],
    groups: readonly Object3D[],
    rest: () => Promise<void>,
    slices = 6,
  ): Promise<void> {
    const { r } = this;
    const off = new Set(hide);
    const all = groups
      .flatMap((g) => g.children)
      .filter((o) => !off.has(o) && !groups.includes(o) && o.visible);
    const others = scene.children.filter((o) => !groups.includes(o) && !off.has(o) && o.visible);
    for (let i = 0; i < slices; i++) {
      const away = [
        ...hide.filter((o) => o.visible),
        ...all.filter((_, k) => k % slices !== i),
        ...(i ? others : []),
      ];
      const old = r.getRenderTarget();
      const over = scene.overrideMaterial;
      const shadows = r.shadowMap.enabled;
      const clear = r.autoClear;
      away.forEach((o) => {
        o.visible = false;
      });
      r.shadowMap.enabled = false;
      scene.overrideMaterial = this.height;
      r.setRenderTarget(this.roofs);
      r.autoClear = !i;
      r.render(scene, this.cam);
      scene.overrideMaterial = over;
      r.shadowMap.enabled = shadows;
      r.setRenderTarget(old);
      r.autoClear = clear;
      away.forEach((o) => {
        o.visible = true;
      });
      await rest();
    }
    this.refresh();
  }

  /** Works out the shadow line again. Call when the sun moves. */
  refresh(): void {
    const old = this.r.getRenderTarget();
    this.r.setRenderTarget(this.edge);
    this.quad.render(this.r);
    this.r.setRenderTarget(old);
  }

  /** 1 where the point sees the sun, 0 in the shade, soft in between. Outside the map it guesses from height alone. */
  readonly at = Fn(([p]: N[]) => {
    const q = p.xz.sub(this.low).div(SIZE).toVar();
    const e = max(q.sub(0.5).abs().x, q.sub(0.5).abs().y);
    const line = texture(this.edge.texture, q).level(0).r;
    const inside = smoothstep(line.sub(9), line.add(13), p.y);
    return mix(inside, smoothstep(90, 330, p.y), smoothstep(0.46, 0.5, e));
  });

  /** Sunlight scattered towards the eye by the haze between the camera and `p`. Shadowed air adds nothing, so towers cast shafts. */
  readonly shafts = Fn(([eye, p, jitter]: N[]) => {
    const v = p.sub(eye).toVar();
    const d = length(v).toVar();
    const r = v.div(max(d, 0.01)).toVar();
    const reach = min(d, 2600).toVar();
    const n = 12;
    const sum = float(0).toVar();
    Loop({ start: int(0), end: int(n), type: 'int' }, ({ i }: N) => {
      // steps grow with distance: most of the visible structure is near
      const a = float(i).add(jitter).div(n);
      const t = a.mul(a).mul(reach);
      const dt = a.mul(2 / n).mul(reach);
      const w = eye.add(r.mul(t)).toVar();
      sum.addAssign(
        this.at(w)
          .mul(dt)
          .mul(U.hazeK)
          .mul(exp(max(w.y, 0).div(-1300)))
          .mul(exp(t.mul(U.hazeK).negate())),
      );
    });
    const c = dot(r, U.sunDir);
    const forward = float(0.75)
      .div(max(float(1.25).sub(c), 0.05).pow(1.5))
      .mul(0.3)
      .add(0.32);
    return U.sun.mul(sum).mul(forward).mul(U.shaft);
  });

  dispose(): void {
    this.roofs.dispose();
    this.edge.dispose();
    this.height.dispose();
    (this.quad.material as NodeMaterial).dispose();
  }
}
export const mapUv = (p: N): N => vec2(p.x.sub(LOW.x), p.z.sub(LOW.y)).div(SIZE);
