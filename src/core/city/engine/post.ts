import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { FXAAPass } from 'three/examples/jsm/postprocessing/FXAAPass.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';

/**
 * Ground-truth ambient occlusion: soft contact darkening where surfaces meet (desk on floor,
 * kerb against wall). The stock pass already skips points and lines; this also skips anything
 * see-through or additive (glass, rain, holograms, beams), which would otherwise cast AO halos.
 * It works at `scale` of the picture's resolution: the shadows are soft, so fewer pixels hardly show.
 */
class SolidGTAOPass extends GTAOPass {
  scale = 1;
  setSize(w: number, h: number): void {
    super.setSize(Math.max(1, Math.round(w * this.scale)), Math.max(1, Math.round(h * this.scale)));
  }
  private hiddenExtra: THREE.Object3D[] = [];
  _overrideVisibility(): void {
    // @ts-expect-error private in the typings, a plain method at runtime
    super._overrideVisibility();
    this.scene.traverse((o) => {
      const mat = (o as THREE.Mesh).material as THREE.Material | undefined;
      if (!o.visible || !mat || Array.isArray(mat)) return;
      if (mat.transparent || !mat.depthWrite || (o as THREE.Sprite).isSprite) {
        o.visible = false;
        this.hiddenExtra.push(o);
      }
    });
  }
  _restoreVisibility(): void {
    // @ts-expect-error private in the typings, a plain method at runtime
    super._restoreVisibility();
    for (const o of this.hiddenExtra) o.visible = true;
    this.hiddenExtra.length = 0;
  }
}
import { BrushPass } from './brushPass';
import { TIERS, type Tier } from './quality';

// Lens: HDR bloom on the neon (rendered half-res), ACES tone mapping, then a finishing pass in
// display space — vignette, film grain, a cool lift in the shadows, and chromatic aberration
// toward the corners on the high tier. A rush of radial blur is driven by camera speed.

const FinishShader = {
  name: 'Finish',
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uCA: { value: 1 },
    uGrain: { value: 0.05 },
    uRush: { value: 0 },
    uAspect: { value: 1 },
    uSun: { value: new THREE.Vector2(0.5, 0.7) },
    uRays: { value: 0 },
    uDay: { value: 0 },
    tMask: { value: null as THREE.Texture | null },
    uBrush: { value: 0 },
  },
  vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uTime, uCA, uGrain, uRush, uAspect, uRays, uDay, uBrush;
    uniform sampler2D tMask;
    uniform vec2 uSun;
    varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    void main(){
      vec2 c = vUv - 0.5;
      // under the brush it is the other time of day
      float day = uBrush > 0.5 ? mix(uDay, 1.0 - uDay, texture2D(tMask, vUv).r) : uDay;
      float r2 = dot(c * vec2(uAspect, 1.0), c * vec2(uAspect, 1.0));
      vec2 off = c * r2 * 0.012 * uCA * (1.0 - 0.8 * day); // daylight edges fringe far more visibly than neon
      vec3 col;
      col.r = texture2D(tDiffuse, vUv + off).r;
      col.g = texture2D(tDiffuse, vUv).g;
      col.b = texture2D(tDiffuse, vUv - off).b;
      // speed rush: a few radial taps, strongest at the edges
      if (uRush > 0.01) {
        vec3 acc = col;
        for (int i = 1; i <= 5; i++) {
          float k = float(i) / 5.0 * uRush * 0.035 * r2 * 4.0;
          acc += texture2D(tDiffuse, vUv - c * k).rgb;
        }
        col = acc / 6.0;
      }
      // Light shafts from the near moon: march toward it, gathering only bright warm light,
      // so its smog-warmed glow streams through the gaps between towers.
      float rays = uRays * (1.0 - day); // the moon's, gone by day
      if (rays > 0.01) {
        vec2 stepv = (uSun - vUv) / 30.0;
        vec2 suv = vUv;
        float decay = 1.0;
        vec3 shafts = vec3(0.0);
        for (int i = 0; i < 30; i++) {
          suv += stepv;
          vec3 s = texture2D(tDiffuse, suv).rgb;
          float warm = max(s.r - s.b, 0.0);
          if (uBrush > 0.5) warm *= 1.0 - mix(uDay, 1.0 - uDay, texture2D(tMask, suv).r);
          shafts += s * max(dot(s, vec3(0.4, 0.45, 0.15)) - 0.5, 0.0) * warm * decay;
          decay *= 0.95;
        }
        // no shafts on top of the moon's disc itself
        float clear = smoothstep(0.06, 0.22, length((vUv - uSun) * vec2(uAspect, 1.0)));
        col += shafts * rays * 0.16 * clear * vec3(1.0, 0.72, 0.45);
      }
      // cool lift in the blacks, warm in the highlights
      col = col + vec3(0.006, 0.004, 0.016) * (1.0 - col) * (1.0 - day);
      // day: a touch more contrast and warmth, like the air has cleared
      col = mix(col, clamp(mix(col, col * col * (3.0 - 2.0 * col), 0.22) * vec3(1.02, 1.0, 0.975), 0.0, 1.0), day);
      float vig = smoothstep(1.05, 0.25, length(c * vec2(uAspect * 0.85, 1.0)));
      col *= mix(mix(0.55, 0.86, day), 1.0, vig);
      col += (h(vUv * 1000.0 + fract(uTime) * 61.0) - 0.5) * uGrain * (1.0 - 0.5 * day);
      gl_FragColor = vec4(col, 1.0);
    }
  `,
};

export class Post {
  composer: EffectComposer;
  readonly brush: BrushPass;
  private glow: Record<string, THREE.IUniform>;
  private bloom: UnrealBloomPass;
  private finish: ShaderPass;
  private output: OutputPass;
  private renderPass: RenderPass;
  private ao: SolidGTAOPass;
  private fxaa = new FXAAPass();
  private aoOn = true;
  private enabled = true;
  private raysOn = true;
  private day = 0;

  private renderer: THREE.WebGLRenderer;

  constructor(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera) {
    this.renderer = renderer;
    const size = renderer.getSize(new THREE.Vector2());
    this.composer = new EffectComposer(renderer);
    this.renderPass = new RenderPass(scene, camera);
    this.bloom = new UnrealBloomPass(new THREE.Vector2(size.x / 2, size.y / 2), 0.8, 0.55, 0.85);
    this.output = new OutputPass();
    this.finish = new ShaderPass(FinishShader);
    this.ao = new SolidGTAOPass(scene, camera, size.x, size.y);
    this.ao.output = GTAOPass.OUTPUT.Default;
    this.ao.updateGtaoMaterial({
      radius: 0.5,
      distanceExponent: 1.6,
      thickness: 1.2,
      scale: 1.25,
      samples: 12,
    });
    this.ao.updatePdMaterial({
      lumaPhi: 10,
      depthPhi: 2,
      normalPhi: 3,
      radius: 6,
      rings: 2,
      samples: 12,
    });
    this.ao.enabled = false;
    this.composer.addPass(this.renderPass);
    this.brush = new BrushPass(scene, camera);
    this.composer.addPass(this.brush);
    this.composer.addPass(this.ao);
    this.composer.addPass(this.bloom);
    this.composer.addPass(this.output);
    this.composer.addPass(this.fxaa);
    this.composer.addPass(this.finish);
    this.finish.uniforms.tMask.value = this.brush.mask;
    // by day only far brighter light glows, and less: under the brush the bloom takes the other side's measure
    const high = this.bloom.materialHighPassFilter;
    this.glow = Object.assign(high.uniforms, {
      tMask: { value: this.brush.mask },
      uBrush: { value: 0 },
      uOther: { value: new THREE.Vector2(1, 1) },
    });
    high.fragmentShader = /* glsl */ `
      uniform sampler2D tDiffuse, tMask;
      uniform float luminosityThreshold, smoothWidth, uBrush;
      uniform vec2 uOther; // threshold, and strength against this side's
      varying vec2 vUv;
      void main(){
        vec4 texel = texture2D(tDiffuse, vUv);
        float v = dot(texel.rgb, vec3(0.299, 0.587, 0.114));
        float m = uBrush > 0.5 ? texture2D(tMask, vUv).r : 0.0;
        float here = smoothstep(luminosityThreshold, luminosityThreshold + smoothWidth, v);
        float there = m > 0.0 ? uOther.y * smoothstep(uOther.x, uOther.x + smoothWidth, v) : 0.0;
        gl_FragColor = texel * mix(here, there, m);
      }`;
  }

  setTier(t: Tier): void {
    const spec = TIERS[t];
    this.enabled = spec.bloom;
    this.finish.uniforms.uCA.value = t === 'high' ? 1 : 0;
    this.raysOn = t === 'high';
    this.aoOn = spec.ao > 0;
    this.ao.scale = spec.ao || 1; // takes effect with setSize
    this.finish.uniforms.uGrain.value = t === 'low' ? 0 : 0.045;
  }

  /** Street level has many close, large emissives: less bloom there keeps the air clear. */
  setStreet(street: number): void {
    const strength = (d: number) => (0.85 - 0.4 * street) * (1 - 0.65 * d);
    const threshold = (d: number) => 0.85 + 0.15 * street + 0.55 * d; // sunlit walls must not glow
    this.bloom.strength = strength(this.day);
    this.bloom.radius = 0.55 - 0.2 * street;
    this.bloom.threshold = threshold(this.day);
    this.glow.uOther.value.set(
      threshold(1 - this.day),
      strength(1 - this.day) / strength(this.day),
    );
  }

  setDay(d: number): void {
    this.day = d;
    this.finish.uniforms.uDay.value = d;
    // the liquid's rim: plain white round a window of day, warm sun (and a film behind it) round a window of night
    this.brush.light(0.9 + 0.65 * d, 0.9 + 0.2 * d, 0.9 - 0.05 * d, d);
  }

  /** Contact shadows: weight 0..1 (0 switches the pass off) and reach in metres. */
  setAO(weight: number, radius: number): void {
    this.ao.enabled = this.aoOn && weight > 0.01;
    if (!this.ao.enabled) return;
    this.ao.blendIntensity = weight;
    this.ao.updateGtaoMaterial({ radius });
  }

  setSize(w: number, h: number): void {
    // the lens draws to textures, which the screen's multisampling does not reach; from here up the pixels are fine enough
    this.fxaa.enabled = this.renderer.getPixelRatio() < 1.5;
    this.composer.setPixelRatio(this.renderer.getPixelRatio());
    this.composer.setSize(w, h);
    this.bloom.resolution.set(w / 2, h / 2);
    this.finish.uniforms.uAspect.value = w / h;
  }

  render(scene: THREE.Scene, camera: THREE.Camera, time: number, rush: number): void {
    if (!this.enabled) {
      this.renderer.setRenderTarget(null);
      this.renderer.render(scene, camera);
      return;
    }
    this.finish.uniforms.uTime.value = time;
    this.finish.uniforms.uRush.value = rush;
    this.finish.uniforms.uBrush.value = this.glow.uBrush.value = this.brush.enabled ? 1 : 0;
    this.composer.render();
  }

  /** Screen position (0..1) of the near moon and how strongly it casts shafts. */
  setSun(x: number, y: number, strength: number): void {
    this.finish.uniforms.uSun.value.set(x, y);
    this.finish.uniforms.uRays.value = this.raysOn ? strength : 0;
  }

  dispose(): void {
    this.bloom.dispose();
    this.brush.dispose();
    this.ao.dispose();
    this.fxaa.dispose();
    this.finish.dispose();
    this.output.dispose();
    this.composer.dispose();
  }
}
