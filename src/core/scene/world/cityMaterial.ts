/**
 * The skyline's one shader: dark facades lit by the hemisphere/key colours, and an emissive
 * window grid derived from world position (no UVs, no textures). Per instance: `aSeed`
 * (pattern), `aLit` (lit ratio). Lit windows flicker unless the tier freezes the skyline.
 * Fog is computed here so far layers can fade into the amber haze instead of plain fog.
 */
import {
  Color,
  ShaderMaterial,
  UniformsLib,
  UniformsUtils,
  Vector2,
  Vector3,
  type IUniform,
} from 'three';
import type { SceneTheme } from '../types';
import { NOISE, OUTPUT } from './glsl';

/** Theme-driven values shared by every city material (one update re-themes them all). */
export function createCityUniforms() {
  return {
    uWall: { value: new Color() },
    uWindow: { value: new Color() },
    uNeonA: { value: new Color() },
    uNeonB: { value: new Color() },
    uHemiSky: { value: new Color() },
    uHemiGround: { value: new Color() },
    uKey: { value: new Color() },
    uKeyDir: { value: new Vector3(0, 1, 0) },
    uWinIntensity: { value: 1 },
    uLitScale: { value: 1 },
    uHaze: { value: new Color() },
    uTime: { value: 0 },
    uAnimate: { value: 1 },
  };
}
export type CityUniforms = ReturnType<typeof createCityUniforms>;

export function applyCityTheme(u: CityUniforms, t: SceneTheme): void {
  u.uWall.value.set(t.palette.concrete);
  u.uWindow.value.set(t.windows.color);
  u.uNeonA.value.set(t.neon[0]);
  u.uNeonB.value.set(t.neon[1]);
  u.uHemiSky.value.set(t.hemi.sky).multiplyScalar(t.hemi.intensity);
  u.uHemiGround.value.set(t.hemi.ground).multiplyScalar(t.hemi.intensity);
  u.uKey.value.set(t.key.color).multiplyScalar(t.key.intensity);
  u.uKeyDir.value.set(...t.key.position).normalize();
  u.uWinIntensity.value = t.windows.intensity;
  // Themes store the ratio for a typical building; 0.32 is the neon default.
  u.uLitScale.value = t.windows.lit / 0.32;
  u.uHaze.value.set(t.haze.color).multiplyScalar(t.haze.strength);
}

export interface CityMaterialOptions {
  /** Window cell size (width, storey height) in metres. */
  cell?: [number, number];
  /** < 1 thins the fog (far silhouettes stay readable). */
  fogScale?: number;
  /** How much distant fog turns to amber haze (0–1). */
  hazeMix?: number;
}

export function createCityMaterial(
  shared: CityUniforms,
  { cell = [1.7, 3.4], fogScale = 1, hazeMix = 0.6 }: CityMaterialOptions = {},
): ShaderMaterial {
  const uniforms: Record<string, IUniform> = {
    ...UniformsUtils.clone(UniformsLib.fog),
    ...shared,
    uCell: { value: new Vector2(...cell) },
    uFogScale: { value: fogScale },
    uHazeMix: { value: hazeMix },
  };
  return new ShaderMaterial({
    name: 'city',
    fog: true,
    uniforms,
    vertexShader: /* glsl */ `
      attribute float aSeed;
      attribute float aLit;
      varying vec3 vWorld;
      varying vec3 vNormalW;
      varying float vSeed;
      varying float vLit;
      varying float vDist;
      void main() {
        mat4 m = modelMatrix;
        #ifdef USE_INSTANCING
          m = m * instanceMatrix;
        #endif
        vec4 wp = m * vec4(position, 1.0);
        vWorld = wp.xyz;
        vNormalW = normalize(mat3(m) * normal);
        vSeed = aSeed;
        vLit = aLit;
        vec4 mv = viewMatrix * wp;
        vDist = -mv.z;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uWall, uWindow, uNeonA, uNeonB, uHemiSky, uHemiGround, uKey, uKeyDir, uHaze;
      uniform float uWinIntensity, uLitScale, uTime, uAnimate, uFogScale, uHazeMix;
      uniform vec2 uCell;
      uniform vec3 fogColor;
      uniform float fogDensity;
      varying vec3 vWorld;
      varying vec3 vNormalW;
      varying float vSeed;
      varying float vLit;
      varying float vDist;
      ${NOISE}
      void main() {
        vec3 n = normalize(vNormalW);
        vec3 light = mix(uHemiGround, uHemiSky, n.y * 0.5 + 0.5) + uKey * max(dot(n, uKeyDir), 0.0) * 0.25;
        vec3 col = uWall * light;
        if (n.y < 0.5) {
          vec2 f = abs(n.x) > 0.5 ? vec2(vWorld.z, vWorld.y) : vec2(vWorld.x, vWorld.y);
          vec2 g = f / uCell;
          vec2 cell = floor(g);
          vec2 l = fract(g);
          float inWin = step(0.22, l.x) * step(l.x, 0.78) * step(0.3, l.y) * step(l.y, 0.74);
          float side = dot(n, vec3(13.0, 0.0, 7.0));
          float h = hash21(cell + vec2(vSeed * 91.7 + side, side));
          float row = hash21(vec2(cell.y, vSeed * 31.0 + side));
          float lit = step(h, vLit * uLitScale) * step(0.12, row);
          float fh = hash21(cell * 1.7 + vSeed * 13.0);
          float flick = mix(1.0, step(0.3, vnoise(vec2(uTime * (2.0 + fh * 6.0), fh * 50.0))), step(0.95, fh) * uAnimate);
          vec3 win = uWindow * mix(0.55, 1.35, hash21(cell + 3.1));
          win = mix(win, uNeonA * 1.4, step(0.965, fh));
          win = mix(win, uNeonB * 1.4, step(0.985, h));
          // Ground-level gloom: the lowest storeys fade into the street haze.
          float base = smoothstep(${(-80).toFixed(1)}, ${(-50).toFixed(1)}, vWorld.y);
          col += win * lit * inWin * flick * uWinIntensity * base;
        }
        gl_FragColor = vec4(col, 1.0);
        ${OUTPUT}
        float fd = fogDensity * fogDensity * uFogScale;
        float fogF = 1.0 - exp(-fd * vDist * vDist);
        vec3 fogC = mix(fogColor, uHaze, uHazeMix * smoothstep(150.0, 650.0, vDist));
        gl_FragColor.rgb = mix(gl_FragColor.rgb, fogC, fogF);
      }
    `,
  });
}
