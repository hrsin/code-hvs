import {
  BackSide,
  type CubeRenderTarget,
  EquirectangularReflectionMapping,
  HalfFloatType,
  LinearFilter,
  LinearSRGBColorSpace,
  Mesh,
  MeshBasicNodeMaterial,
  NodeMaterial,
  PMREMGenerator,
  QuadMesh,
  RenderTarget,
  RepeatWrapping,
  type Scene,
  SphereGeometry,
  type WebGPURenderer,
} from 'three/webgpu';
import { cloudNoise } from './noise3d';
import { type N, T } from './tsl';
import { heraldAir, U } from './air';
import type { Mood } from './moods';
import { skyUv, starlight, soft, P, turned, skyDir, clear, PI, dirOf } from './sky-maths';

const {
  uniform,
  texture,
  mix,
  uv,
  Fn,
  normalize,
  positionLocal,
  vec2,
  max,
  exp,
  cameraPosition,
  float,
  dot,
  min,
  smoothstep,
  texture3D,
  vec3,
  If,
  pow,
  floor,
  fract,
  Loop,
  Break,
  vec4,
  sin,
} = T;

const BASE = 1500;

const TOP = 3900;

/** Paints the sky once per time of day, a few tiles per frame, and derives reflections from the same picture. */
export class Sky {
  readonly dome: Mesh;
  readonly noise = cloudNoise(77);
  private quad: QuadMesh;
  private envQuad: QuadMesh;
  private blendQuad: QuadMesh;
  /** Two skies: the one showing, and the one being painted or faded in. The same for what shiny surfaces reflect. */
  private panos: [RenderTarget, RenderTarget];
  private envs: [RenderTarget, RenderTarget];
  private envMix: RenderTarget;
  private shown = 0;
  private fade = uniform(0);
  private source: N;
  private pmrem: PMREMGenerator;
  private envTarget: CubeRenderTarget | null = null;
  private tile = -1;
  private readonly tiles = 24;
  private queued = false;
  readonly drift = uniform(0);
  constructor(
    private r: WebGPURenderer,
    private scene: Scene,
    w = 4096,
  ) {
    const mk = (a: number, b: number) => {
      const t = new RenderTarget(a, b, {
        type: HalfFloatType,
        depthBuffer: false,
        minFilter: LinearFilter,
        magFilter: LinearFilter,
        colorSpace: LinearSRGBColorSpace,
      });
      t.texture.wrapS = RepeatWrapping;
      t.texture.mapping = EquirectangularReflectionMapping;
      return t;
    };
    this.panos = [mk(w, w / 4), mk(w, w / 4)];
    this.envs = [mk(512, 256), mk(512, 256)];
    this.envMix = mk(512, 256);
    this.pmrem = new PMREMGenerator(r);
    this.source = texture(this.panos[1].texture).level(0);
    const m = new NodeMaterial();
    m.fragmentNode = this.paint();
    m.depthTest = m.depthWrite = false;
    this.quad = new QuadMesh(m);
    const e = new NodeMaterial();
    e.fragmentNode = this.paintEnv();
    e.depthTest = e.depthWrite = false;
    this.envQuad = new QuadMesh(e);
    const x = new NodeMaterial();
    x.fragmentNode = mix(
      texture(this.envs[0].texture, uv()),
      texture(this.envs[1].texture, uv()),
      this.fade,
    );
    x.depthTest = x.depthWrite = false;
    this.blendQuad = new QuadMesh(x);
    const dm = new MeshBasicNodeMaterial({ side: BackSide, depthWrite: false });
    dm.fog = false;
    dm.colorNode = Fn(() => {
      const d = normalize(positionLocal).toVar();
      return this.seen(d, starlight(d).mul(U.stars)).rgb.add(heraldAir(d, float(9000)));
    })();
    this.dome = new Mesh(new SphereGeometry(9500, 48, 24), dm);
    this.dome.renderOrder = 10;
    this.dome.frustumCulled = false;
    this.dome.onBeforeRender = (_r, _s, cam) => {
      this.dome.position.copy(cam.position);
    };
    this.dome.name = 'sky';
  }
  /** The sky as still water shows it: the painting alone, without stars or haze. */
  readonly mirror = Fn(([d]: N[]) => {
    const q = skyUv(d).toVar();
    const at = vec2(q.x.add(this.drift), q.y);
    return mix(
      texture(this.panos[0].texture, at).level(0).rgb,
      texture(this.panos[1].texture, at).level(0).rgb,
      this.fade,
    );
  });
  /**
   * The sky as it shows in a direction, behind the haze, and in the last number how much cloud shows there. The Herald's
   * light in the air is left out: whoever stands in front of the sky has it in front of them too (city/backdrop.ts).
   */
  seen(d: N, stars: N = vec3(0)): N {
    const q = skyUv(d).toVar();
    const at = vec2(q.x.add(this.drift), q.y);
    const c = mix(
      texture(this.panos[0].texture, at).level(0),
      texture(this.panos[1].texture, at).level(0),
      this.fade,
    ).toVar();
    // the same haze as the city, for a wall 9 km away, so towers melt into the sky without an edge
    const y = max(d.y, 0.003);
    const th = U.hazeK
      .mul(exp(cameraPosition.y.div(-1300)))
      .mul(1300)
      .mul(float(1).sub(exp(y.mul(-9000 / 1300))))
      .div(max(y, 0.0025));
    const s = max(dot(d, U.sunDir), 0);
    const hz = mix(U.haze, U.hazeSun, s.pow(6).mul(0.75).add(s.mul(0.12)));
    const k = exp(min(th, 40).mul(mix(-1.5, -0.55, smoothstep(-0.03, 0.16, d.y))))
      .mul(smoothstep(-0.012, 0.075, d.y))
      .toVar();
    return vec4(mix(hz, c.rgb.add(stars.mul(c.a.pow(3))), k), c.a.oneMinus().mul(k));
  }
  private density = Fn(([p]: N[]) => {
    const h = p.y
      .sub(BASE)
      .div(TOP - BASE)
      .toVar();
    const weather = texture3D(
      this.noise,
      soft(
        vec3(p.x, 0, p.z)
          .div(26000)
          .add(vec3(0.17, 0.33, 0.41)),
      ),
    ).r;
    const cov = smoothstep(
      float(0.72).sub(P.cover.mul(0.42)),
      float(0.98).sub(P.cover.mul(0.42)),
      weather.mul(1.35),
    ).toVar();
    const n = texture3D(this.noise, soft(turned(p.div(vec3(6400, 5200, 6400))))).r;
    const f = texture3D(this.noise, soft(turned(p.div(1500)))).g;
    const w = texture3D(this.noise, soft(turned(p.div(420)))).b;
    // flat bases, tops eroded into cauliflower
    const shape = smoothstep(0, 0.09, h).mul(smoothstep(1.0, 0.25, h.div(max(cov, 0.05))));
    const d = n
      .mul(1.25)
      .add(cov.mul(0.55))
      .sub(0.86)
      .mul(shape)
      .sub(float(1).sub(f).mul(0.16))
      .sub(float(1).sub(w).mul(0.055))
      .toVar();
    return max(d, 0).mul(cov);
  });
  private paint(): N {
    return Fn(() => {
      const d = skyDir(uv()).toVar();
      const c = clear(d).toVar();
      const open = float(1).toVar();
      If(d.y.greaterThan(0.012), () => {
        const t0 = float(BASE).div(d.y).toVar();
        const t1 = min(float(TOP).div(d.y), t0.add(16000));
        const n = 72;
        const dt = t1.sub(t0).div(n).toVar();
        const s = dot(d, P.sunDir).toVar();
        const hg = (g: number) =>
          float((1 - g * g) / (4 * PI)).div(
            pow(max(float(1 + g * g).sub(s.mul(2 * g)), 1e-3), 1.5),
          );
        const phase = hg(0.6).mul(2.4).add(hg(-0.25).mul(4)).add(0.45).toVar();
        const at = floor(uv().mul(vec2(4096, 1024)));
        const jitter = fract(fract(dot(at, vec2(0.06711056, 0.00583715))).mul(52.9829189));
        const tr = float(1).toVar();
        const L = vec3(0).toVar();
        const far = float(0).toVar();
        const t = t0.add(dt.mul(jitter)).toVar();
        Loop(n, () => {
          const p = d.mul(t).toVar();
          const q = this.density(p).toVar();
          If(q.greaterThan(0.002), () => {
            const o = float(0).toVar();
            for (const [k, w] of [
              [60, 60],
              [170, 130],
              [380, 260],
              [800, 500],
            ] as const) {
              o.addAssign(this.density(p.add(P.sunDir.mul(k))).mul(w));
            }
            const sun = exp(o.mul(-0.022))
              .mul(0.8)
              .add(exp(o.mul(-0.005)).mul(0.2));
            const h = p.y
              .sub(BASE)
              .div(TOP - BASE)
              .clamp(0, 1);
            const powder = float(1)
              .sub(exp(q.mul(-14)))
              .mul(0.6)
              .add(0.4);
            const lit = P.cloudLit
              .mul(sun)
              .mul(phase)
              .mul(powder)
              .add(P.cloudShade.mul(h.mul(0.9).add(0.55)));
            const a = float(1)
              .sub(exp(q.mul(dt).mul(-0.03)))
              .toVar();
            L.addAssign(lit.mul(a).mul(tr));
            far.addAssign(t.mul(a).mul(tr));
            tr.mulAssign(float(1).sub(a));
          });
          If(tr.lessThan(0.01), () => {
            Break();
          });
          t.addAssign(dt);
        });
        const cover = float(1).sub(tr).toVar();
        const dist = far.div(max(cover, 1e-3));
        const fade = exp(dist.div(-19000))
          .mul(smoothstep(0.012, 0.07, d.y))
          .toVar();
        c.assign(mix(c, L.add(c.mul(tr)), fade));
        open.assign(float(1).sub(cover.mul(fade)));
      });
      return vec4(c.clamp(0, 60), open); // the last number is how much clear sky shows, for the stars
    })();
  }
  /** What a shiny surface inside the city sees: this sky above, a dark broken skyline, amber streets below. */
  private paintEnv(): N {
    return Fn(() => {
      const q = uv();
      const d = dirOf(q).toVar();
      const sky = this.source.sample(q).level(0).rgb.toVar();
      const a = floor(q.x.mul(46));
      const r = fract(sin(a.mul(91.7)).mul(4375.5));
      const top = r.mul(0.42).add(0.16);
      const wall = mix(P.haze.mul(0.62), P.street.mul(0.16), smoothstep(-0.35, -0.85, d.y)).toVar();
      const cell = fract(
        sin(dot(floor(vec2(q.x.mul(330), q.y.mul(150))), vec2(12.98, 78.23))).mul(43758.5),
      );
      const inWall = smoothstep(top.add(0.012), top.sub(0.012), d.y);
      wall.addAssign(
        vec3(1, 0.6, 0.28)
          .mul(smoothstep(0.9, 1, cell))
          .mul(P.lit)
          .mul(0.7)
          .mul(smoothstep(-0.9, -0.2, d.y)),
      );
      sky.mulAssign(P.cool);
      const c = mix(sky, wall.add(sky.mul(0.06)), inWall);
      return vec4(
        mix(c, P.street.mul(P.lamps.mul(0.42).add(0.12)), smoothstep(-0.6, -0.98, d.y)),
        1,
      );
    })();
  }
  /** Starts painting the sky of a mood behind the one that shows. `instant` finishes and shows it in this call. */
  begin(m: Mood, instant = false): void {
    P.sunDir.value.set(...m.sunDir).normalize();
    P.cover.value = m.cloudCover;
    P.lit.value = m.lit;
    P.lamps.value = m.lamps;
    P.cool.value.set(...m.cool);
    for (const k of [
      'horizon',
      'zenith',
      'glow',
      'cloudLit',
      'cloudShade',
      'haze',
      'street',
    ] as const) {
      P[k].value.setRGB(...m[k]);
    }
    this.tile = 0;
    this.queued = true;
    if (instant) {
      while (this.step());
      this.show(1);
    }
  }
  /** True once the sky asked for is painted and may be faded in. */
  get painted(): boolean {
    return this.tile < 0;
  }
  /** Paints one tile. Returns false when there is nothing left to do. */
  step(): boolean {
    if (this.tile < 0) return false;
    const { r } = this;
    const pano = this.panos[1 - this.shown]!;
    const old = r.getRenderTarget();
    const w = pano.width / this.tiles;
    const auto = r.autoClear;
    r.autoClear = false;
    pano.scissorTest = true;
    pano.scissor.set(Math.round(this.tile * w), 0, Math.ceil(w), pano.height);
    r.setRenderTarget(pano);
    this.quad.render(r);
    r.setRenderTarget(old);
    r.autoClear = auto;
    if (++this.tile < this.tiles) return true;
    this.tile = -1;
    pano.scissorTest = false;
    this.source.value = pano.texture;
    r.setRenderTarget(this.envs[1 - this.shown]!);
    this.envQuad.render(r);
    r.setRenderTarget(old);
    return false;
  }
  /** Fades from the old sky (0) to the new one (1), with its reflections. `light` skips the reflections, which cost more and may lag a few frames. */
  show(k: number, light = false): void {
    if (!this.queued) return;
    this.fade.value = this.shown ? 1 - k : k;
    if (light) return;
    const { r } = this;
    const old = r.getRenderTarget();
    r.setRenderTarget(this.envMix);
    this.blendQuad.render(r);
    r.setRenderTarget(old);
    // always the same target: a new texture would make every material in the city build its shader again
    this.envTarget = this.pmrem.fromEquirectangular(this.envMix.texture, this.envTarget);
    this.scene.environment = this.envTarget.texture;
    if (k >= 1) {
      this.shown = 1 - this.shown;
      this.queued = false;
    }
  }
  dispose(): void {
    for (const t of [...this.panos, ...this.envs, this.envMix]) t.dispose();
    (this.blendQuad.material as NodeMaterial).dispose();
    this.envTarget?.dispose();
    this.pmrem.dispose();
    this.noise.dispose();
    (this.quad.material as NodeMaterial).dispose();
    (this.envQuad.material as NodeMaterial).dispose();
    this.dome.geometry.dispose();
    (this.dome.material as MeshBasicNodeMaterial).dispose();
    this.scene.environment = null;
  }
}
