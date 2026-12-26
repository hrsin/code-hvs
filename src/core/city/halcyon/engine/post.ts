import {
  ACESFilmicToneMapping,
  BlendMode,
  type Data3DTexture,
  MaterialBlending,
  NoToneMapping,
  type PerspectiveCamera,
  RenderPipeline,
  Scene,
  SRGBColorSpace,
  Vector3,
  type WebGPURenderer,
} from 'three/webgpu';
import { type N, T } from './tsl';
import type { SunMap } from './sunmap';
import { cloudDeck } from './deck';
import { ssgi } from 'three/addons/tsl/display/SSGINode.js';
import { ao } from 'three/addons/tsl/display/GTAONode.js';
import { airAt, U } from './air';
import { taau } from 'three/addons/tsl/display/TAAUNode.js';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { dof } from 'three/addons/tsl/display/DepthOfFieldNode.js';
import type { Front } from './front';

const {
  uniform,
  pass,
  mrt,
  output,
  packNormalToRGB,
  normalView,
  velocity,
  vec4,
  diffuseColor,
  sample,
  unpackRGBToNormal,
  float,
  vec3,
  Fn,
  getViewPosition,
  screenUV,
  mix,
  smoothstep,
  min,
  max,
  fract,
  sin,
  dot,
  vec2,
  select,
  rtt,
  convertToTexture,
  length,
  Loop,
  int,
  texture,
  positionView,
  uv,
  renderOutput,
  clamp,
} = T;

export interface PostOptions {
  front: Front & { front: Scene };
  debug?: string | null;
  gi: 'ssgi' | 'gtao' | 'none';
  scale: number;
  blur: boolean;
  /** Leaves out the picture of which way each surface faces, which only `gi` reads: less for every shader to write. */
  plain?: boolean;
}

/** Lens and finish. Order matters: light in linear HDR first, history next, lens, then one tone map and grade at the end. */
export class Post {
  readonly pipe: RenderPipeline;
  readonly exposure = uniform(1);
  readonly focus = uniform(1e5);
  readonly bokeh = uniform(0);
  readonly shutter = uniform(0.45);
  private time = uniform(0);
  readonly lift = uniform(vec3Value(0.0, 0.004, 0.012));
  readonly gain = uniform(vec3Value(1.02, 1.0, 0.98));
  readonly sat = uniform(1.06);
  readonly contrast = uniform(1.1);
  private nodes: { dispose?: () => void }[] = [];
  private scenePass: N;
  private input: N;
  private steps: { value: number } | null = null;
  constructor(
    private renderer: WebGPURenderer,
    scene: Scene,
    private camera: PerspectiveCamera,
    sunMap: SunMap,
    noise: Data3DTexture,
    o: PostOptions,
  ) {
    renderer.toneMapping = NoToneMapping;
    this.pipe = new RenderPipeline(renderer);
    this.pipe.outputColorTransform = false;
    const p = pass(scene, camera, { samples: 0 });
    this.scenePass = p;
    const flat = o.plain && o.gi === 'none';
    const targets = mrt({
      output,
      ...(flat ? {} : { normal: packNormalToRGB(normalView) }),
      velocity,
      ...(o.gi === 'ssgi' ? { albedo: vec4(diffuseColor.rgb, 1) } : {}),
    });
    for (const k of ['normal', 'velocity', 'albedo']) {
      targets.setBlendMode(k, new BlendMode(MaterialBlending));
    }
    p.setMRT(targets);
    p.setResolutionScale(o.scale);
    const beauty = p.getTextureNode('output');
    const depth = p.getTextureNode('depth');
    const nTex = flat ? beauty : p.getTextureNode('normal');
    const vel = p.getTextureNode('velocity');
    const normals = sample((q: N) => unpackRGBToNormal(nTex.sample(q)));
    const inv = uniform(camera.projectionMatrixInverse);
    const world = uniform(camera.matrixWorld);
    const deck = cloudDeck(noise);
    let occ: N = float(1);
    let light: N = vec3(0);
    if (o.gi === 'ssgi') {
      const g = ssgi(beauty, depth as never, normals as never, camera) as N;
      g.resolutionScale = 0.5;
      g.sliceCount.value = 1;
      g.stepCount.value = 10;
      g.radius.value = 9;
      g.useScreenSpaceSampling.value = false;
      g.thickness.value = 2.5;
      g.expFactor.value = 1.8;
      g.giIntensity.value = 5;
      g.aoIntensity.value = 1.15;
      occ = g.getAONode().r;
      light = g.getGINode().rgb.mul(p.getTextureNode('albedo').rgb);
      this.nodes.push(g);
      this.steps = g.stepCount;
    } else if (o.gi === 'gtao') {
      const g = ao(depth as never, normals as never, camera) as N;
      g.resolutionScale = 0.5;
      g.radius.value = 5;
      g.samples.value = 12;
      g.useTemporalFiltering = true;
      occ = g.getTextureNode().r;
      this.nodes.push(g);
    }
    // shade the surface, not the air in front of it: take the haze off, darken, put the same haze back. Clouds and shafts of light belong to every tier
    const c: N = Fn(() => {
      const d = depth.r;
      const w = world.mul(vec4(getViewPosition(screenUV, d, inv), 1)).xyz;
      const a = airAt(w).toVar();
      const raw = beauty.rgb;
      const k = mix(1, occ, smoothstep(0.02, 0.2, a.a));
      const lit = min(raw, a.rgb)
        .add(max(raw.sub(a.rgb), 0).mul(k))
        .add(light.mul(a.a));
      const eye = world.mul(vec4(0, 0, 0, 1)).xyz;
      const j = fract(
        sin(dot(screenUV.mul(717.3).add(this.time), vec2(12.9898, 78.233))).mul(43758.5453),
      );
      return vec4(
        deck(
          eye,
          w,
          select(p.getViewZNode().lessThan(-9000), raw, lit).add(sunMap.shafts(eye, w, j)),
          j,
        ).clamp(0, 18),
        1,
      );
    })();
    // the upscaler needs its input at render size, not window size, or its history never lines up
    this.input = rtt(c, null, null, { resolutionScale: o.scale });
    const history = taau(this.input, depth as never, vel as never, camera) as N;
    this.nodes.push(history);
    const all = this.sharp(renderer, p, camera, history, o.front);
    this.history = all;
    let lens: N = all;
    this.depth = p.getViewZNode();
    if (o.blur) {
      const src = convertToTexture(lens);
      lens = Fn(() => {
        const v = vel.sample(screenUV).xy.mul(vec2(-0.5, 0.5)).mul(this.shutter).toVar();
        const l = length(v);
        const q = v.mul(min(float(1), float(0.035).div(max(l, 1e-6)))).toVar();
        const s = vec3(0).toVar();
        const j = fract(
          sin(dot(screenUV.mul(913.7).add(this.time), vec2(12.9898, 78.233))).mul(43758.5453),
        );
        Loop({ start: int(0), end: int(9), type: 'int' }, ({ i }: N) => {
          s.addAssign(src.sample(screenUV.add(q.mul(float(i).add(j).div(9).sub(0.5)))).rgb);
        });
        return vec4(s.div(9), 1);
      })();
    }
    const { out, sharp, glow: b } = this.finish(lens);
    this.pipe.outputNode = out;
    const stage: Record<string, N> = {
      beauty,
      lit: this.input,
      history: convertToTexture(history),
      lens: sharp,
      bloom: b,
      normal: nTex,
    };
    if (o.debug && stage[o.debug]) this.pipe.outputNode = Post.show(stage[o.debug]);
  }
  private eye!: PerspectiveCamera;
  private front!: Front & { front: Scene };
  private seen = true;
  private ahead = new Vector3();
  /** Lays the front layer over the finished history. It has a camera of its own, because the upscaler nudges the city's a little every frame. */
  private sharp(
    r: WebGPURenderer,
    p: N,
    camera: PerspectiveCamera,
    history: N,
    f: Front & { front: Scene },
  ): N {
    const back = (r as unknown as { reversedDepthBuffer?: boolean }).reversedDepthBuffer === true;
    const near = uniform(camera.near);
    const far = uniform(camera.far);
    const d = texture(p.renderTarget.depthTexture, screenUV).r;
    const z = near.mul(far).div(
      far
        .sub(near)
        .mul(back ? d.oneMinus() : d)
        .sub(far),
    );
    f.dress(smoothstep(1.2, 2.2, z.sub(positionView.z)));
    this.front = f;
    this.eye = camera.clone();
    const layer = pass(f.front, this.eye, { samples: 0 }) as N;
    const draw = layer.updateBefore.bind(layer);
    let clean = false;
    layer.updateBefore = (x: unknown) => {
      if (!this.seen && clean) return;
      clean = !this.seen;
      f.front.visible = this.seen;
      draw(x);
    };
    this.nodes.push(layer);
    return Fn(() => {
      const under = history.rgb.toVar();
      const s = layer.getTextureNode('output');
      return vec4(under.mul(s.a.oneMinus()).add(s.rgb), 1);
    })();
  }
  /** Bloom, exposure, vignette, tone, grade and grain: the same finish for the moving picture and for photographs. */
  private finish(lens: N): { out: N; sharp: N; glow: N } {
    const sharp = convertToTexture(lens);
    const b = bloom(sharp, 0.32, 0.62, 1.1) as N;
    b.smoothWidth.value = 1.6;
    this.nodes.push(b);
    const out: N = Fn(() => {
      const q = uv().toVar();
      const away = q.sub(vec2(0.5, 0.46));
      const far = length(away.mul(vec2(1.6, 1))).toVar();
      const wave = sin(far.mul(34).sub(U.pass.mul(11)))
        .mul(U.pass)
        .mul(0.012);
      const k = away.div(max(far, 0.05)).mul(wave);
      const through = vec3(
        sharp.sample(q.add(k.mul(1.35))).r,
        sharp.sample(q.add(k)).g,
        sharp.sample(q.add(k.mul(0.65))).b,
      ).add(vec3(0.008, 0.03, 0.04).mul(U.pass.pow(3)).mul(far.add(0.25)));
      const x = through.add(b.rgb).mul(this.exposure).toVar();
      const r = length(q.sub(0.5).mul(vec2(1.15, 1)));
      x.mulAssign(float(1).sub(smoothstep(0.3, 0.86, r).mul(0.34)));
      const t = renderOutput(vec4(x, 1), ACESFilmicToneMapping, SRGBColorSpace).rgb.toVar();
      const g = t
        .sub(0.36)
        .mul(this.contrast)
        .add(0.36)
        .mul(this.gain)
        .add(this.lift.mul(float(1).sub(t)))
        .toVar();
      const l = dot(g, vec3(0.2126, 0.7152, 0.0722));
      g.assign(mix(vec3(l), g, this.sat));
      const n = fract(
        sin(dot(q.mul(vec2(1920, 1080)).floor().add(this.time.mul(61)), vec2(12.9898, 78.233))).mul(
          43758.5453,
        ),
      ).sub(0.5);
      return vec4(clamp(g.add(n.mul(0.022).mul(float(1.1).sub(l))), 0, 1), 1);
    })();
    return { out, sharp, glow: b };
  }
  private history!: N;
  private depth!: N;
  private still: RenderPipeline | null = null;
  private photo = false;
  /** Swaps motion blur for a lens that can be focused. The city itself is drawn as before, so nothing has to be built again but these last steps. */
  photograph(on: boolean): void {
    this.photo = on;
    this.shutter.value = on ? 0 : 0.45;
    if (!on || this.still) return;
    const f = dof(
      convertToTexture(this.history),
      this.depth as never,
      this.focus as never,
      this.focus.mul(0.55) as never,
      this.bokeh as never,
    ) as N;
    this.nodes.push(f);
    this.still = new RenderPipeline(this.renderer);
    this.still.outputColorTransform = false;
    this.still.outputNode = this.finish(f).out;
  }
  /** Shows one stage of the chain on its own, for finding faults. */
  static show(n: N): N {
    return Fn(() => {
      const c = n.rgb;
      const bad = c.x.add(c.y).add(c.z);
      return vec4(
        select(
          bad.greaterThan(-1).and(bad.lessThan(1e4)),
          c.div(c.add(1)).pow(0.4545),
          vec3(1, 0, 1),
        ),
        1,
      );
    })();
  }
  /** Fewer steps for bounced light: a little less depth in corners, about a millisecond saved. */
  lighten(): void {
    if (this.steps) this.steps.value = 6;
  }
  setScale(s: number): void {
    this.scenePass.setResolutionScale(s);
    this.input.setResolutionScale?.(s);
  }
  render(t: number): void {
    const c = this.camera;
    const e = this.eye;
    this.seen = this.front.visible(
      c.position,
      this.ahead.set(0, 0, -1).applyQuaternion(c.quaternion),
    );
    if (this.seen) {
      e.position.copy(c.position);
      e.quaternion.copy(c.quaternion);
      e.fov = c.fov;
      e.aspect = c.aspect;
      e.filmOffset = c.filmOffset;
      e.updateProjectionMatrix();
      e.updateMatrixWorld(true);
    }
    this.time.value = t % 7;
    (this.photo && this.still && (this.bokeh.value as number) > 0
      ? this.still
      : this.pipe
    ).render();
  }
  dispose(): void {
    this.nodes.forEach((n) => n.dispose?.());
    this.scenePass.dispose();
    this.pipe.dispose();
    this.still?.dispose();
  }
}

function vec3Value(x: number, y: number, z: number): Vector3 {
  return new Vector3(x, y, z);
}
