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
  Material,
  Mesh,
  BufferGeometry,
  Float32BufferAttribute,
  Scene as ThreeScene,
  MeshBasicMaterial,
  ShaderMaterial,
  Vector2,
  type Object3D,
  type Scene,
} from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import type { Engine } from './engine';
import { compileInParts } from './loader';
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
  /**
   * Compile, off the main thread where the driver allows, the shader variants the composer
   * draws with: scene materials as rendered into a target (no tone mapping, linear output,
   * a different program from the on-screen one) and the black stand-in of the bloom pass.
   */
  prepare(): Promise<void>;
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

/** Every material a pass holds, as a property or in an array property (pass internals vary). */
function passMaterials(passes: readonly object[]): Material[] {
  const out = new Set<Material>();
  for (const p of passes)
    for (const v of Object.values(p))
      for (const m of Array.isArray(v) ? v : [v]) if (m instanceof Material) out.add(m);
  return [...out];
}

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

  const hidden: Object3D[] = [];
  const darken = (o: Object3D) => {
    const m = o as Object3D & { material?: Material | Material[]; isMesh?: boolean };
    if (!m.material || bloomLayer.test(o.layers)) return;
    // A surface that writes no depth (sky, haze, particles, light cones) occludes
    // nothing, so the bloom pass can skip it instead of drawing it black: one draw call less.
    const single = Array.isArray(m.material) ? null : m.material;
    if (single && !single.depthWrite && o.visible) {
      o.visible = false;
      hidden.push(o);
      return;
    }
    stash.set(o, m.material);
    m.material = dark;
  };
  const restore = () => {
    for (const [o, mat] of stash)
      (o as Object3D & { material: Material | Material[] }).material = mat;
    stash.clear();
    for (const o of hidden) o.visible = true;
    hidden.length = 0;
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
    async prepare() {
      const previous = renderer.getRenderTarget();
      renderer.setRenderTarget(composer.renderTarget1);
      try {
        await compileInParts(renderer, scene, camera);
        scene.traverse(darken);
        await compileInParts(renderer, scene, camera);
        restore();
        // The passes' own full-screen materials (bloom levels, composite, mix, output) into a
        // target, then the final pass to the screen, on a quad shaped like three's FullScreenQuad
        // (position + uv only: the attribute set is part of the program key).
        const quad = new BufferGeometry();
        quad.setAttribute(
          'position',
          new Float32BufferAttribute([-1, 3, 0, -1, -1, 0, 3, -1, 0], 3),
        );
        quad.setAttribute('uv', new Float32BufferAttribute([0, 2, 0, 0, 2, 0], 2));
        const warm = async (materials: Material[]) => {
          const passes = new ThreeScene();
          for (const m of materials) passes.add(new Mesh(quad, m));
          await renderer.compileAsync(passes, camera);
        };
        await warm(passMaterials([bloomPass, mixPass, outputPass]));
        renderer.setRenderTarget(null);
        await warm(passMaterials([finalPass]));
        quad.dispose();
      } finally {
        restore();
        renderer.setRenderTarget(previous);
      }
    },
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
