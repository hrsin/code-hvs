/**
 * Post-processing (Brief §7.5, ADR-014): three/examples EffectComposer.
 * - Selective bloom: objects on BLOOM_LAYER glow. The bloom composer renders the scene with
 *   every other mesh swapped to an unlit black material (so they still occlude the glow), then
 *   the main composer adds that texture back. Three's own "selective bloom" technique.
 * - Final pass: chromatic aberration (high tier only), vignette, film grain.
 * - Off on the low tier: the engine renders directly (tone mapping by the renderer).
 */
import {
  Color,
  Layers,
  MeshBasicMaterial,
  ShaderMaterial,
  Vector2,
  type Material,
  type Object3D,
  type Scene,
} from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import type { Engine } from './engine';
import type { TierConfig } from './quality';
import { FinalFxShader } from './shaders/finalFx';
import type { SceneTheme } from './types';
import type { LensState } from './world/types';

export const BLOOM_LAYER = 1;

/** Make an object (and its subtree) glow. */
export function markBloom(root: Object3D): void {
  root.traverse((o) => o.layers.enable(BLOOM_LAYER));
}

export interface PostFx {
  apply(tier: TierConfig, theme: SceneTheme): void;
  /** Singularity lensing for this frame (ignored unless the tier enables lensing). */
  setLens(lens: LensState | null, aspect: number): void;
  /** Whether the composer is currently rendering (false on the low tier). */
  enabled(): boolean;
  dispose(): void;
}

const MixShader = {
  name: 'BloomMixShader',
  uniforms: { baseTexture: { value: null }, bloomTexture: { value: null } },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D baseTexture;
    uniform sampler2D bloomTexture;
    varying vec2 vUv;
    void main() { gl_FragColor = texture2D(baseTexture, vUv) + vec4(texture2D(bloomTexture, vUv).rgb, 0.0); }
  `,
};

export function createPostFx(engine: Engine): PostFx {
  const { renderer, scene, camera } = engine;
  const bloomLayer = new Layers();
  bloomLayer.set(BLOOM_LAYER);
  const dark = new MeshBasicMaterial({ color: 0x000000, fog: false });
  const black = new Color(0x000000);
  const stash = new Map<Object3D, Material | Material[]>();

  const bloomComposer = new EffectComposer(renderer);
  bloomComposer.renderToScreen = false;
  const bloomPass = new UnrealBloomPass(new Vector2(1, 1), 1, 0.5, 0);
  bloomComposer.addPass(new RenderPass(scene, camera));
  bloomComposer.addPass(bloomPass);

  const composer = new EffectComposer(renderer);
  const mixPass = new ShaderPass(
    new ShaderMaterial({
      ...MixShader,
      uniforms: {
        baseTexture: { value: null },
        bloomTexture: { value: bloomComposer.renderTarget2.texture },
      },
    }),
    'baseTexture',
  );
  mixPass.needsSwap = true;
  const finalPass = new ShaderPass(FinalFxShader);
  const outputPass = new OutputPass();
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(mixPass);
  composer.addPass(outputPass);
  composer.addPass(finalPass);

  const darken = (o: Object3D) => {
    const m = o as Object3D & { material?: Material | Material[]; isMesh?: boolean };
    if (m.material && !bloomLayer.test(o.layers)) {
      stash.set(o, m.material);
      m.material = dark;
    }
  };
  const restore = () => {
    for (const [o, mat] of stash)
      (o as Object3D & { material: Material | Material[] }).material = mat;
    stash.clear();
  };

  let useBloom = true;
  let time = 0;
  const render = (dt: number) => {
    time += dt;
    finalPass.uniforms.uTime!.value = time;
    if (useBloom) {
      const bg = (scene as Scene).background;
      scene.background = black;
      scene.traverse(darken);
      bloomComposer.render(dt);
      restore();
      scene.background = bg;
    }
    composer.render(dt);
  };

  const offResize = engine.onResize((w, h) => {
    const dpr = renderer.getPixelRatio();
    for (const c of [bloomComposer, composer]) {
      c.setPixelRatio(dpr);
      c.setSize(w, h);
    }
  });

  let on = false;
  let lensing = false;
  const lensU = finalPass.uniforms.uLens!.value as number[];
  const fx: PostFx = {
    setLens(lens, aspect) {
      lensU[3] = lensing && lens ? lens.strength : 0;
      if (!lens) return;
      lensU[0] = lens.x;
      lensU[1] = lens.y;
      lensU[2] = lens.radius;
      finalPass.uniforms.uAspect!.value = aspect;
    },
    apply(tier, theme) {
      const { bloom, vignette, grain, chromaticAberration } = theme.postfx;
      bloomPass.strength = bloom.strength;
      bloomPass.radius = bloom.radius;
      bloomPass.threshold = bloom.threshold;
      useBloom = bloom.strength > 0;
      mixPass.enabled = useBloom;
      finalPass.uniforms.uVignette!.value = vignette;
      finalPass.uniforms.uGrain!.value = grain;
      finalPass.uniforms.uAberration!.value = tier.chromaticAberration ? chromaticAberration : 0;
      lensing = tier.lensing;
      on = tier.postfx;
      engine.setRenderer(on ? render : null);
    },
    enabled: () => on,
    dispose() {
      offResize();
      engine.setRenderer(null);
      restore();
      bloomPass.dispose();
      mixPass.dispose();
      finalPass.dispose();
      outputPass.dispose();
      bloomComposer.dispose();
      composer.dispose();
      dark.dispose();
    },
  };
  return fx;
}
