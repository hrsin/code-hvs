/**
 * Shared GLSL snippets for the world's ShaderMaterials. `OUTPUT` must end every fragment
 * shader: it applies tone mapping and the sRGB transform when rendering straight to the screen
 * (low tier) and is a no-op into the post-processing render targets (OutputPass does it there).
 */
export const OUTPUT = /* glsl */ `
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
`;

/** Cheap hash / value noise, good enough for flicker, stars and swirl. */
export const NOISE = /* glsl */ `
  float hash11(float p) { p = fract(p * 0.1031); p *= p + 33.33; p *= p + p; return fract(p); }
  float hash21(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
  float hash31(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
  float vnoise(vec2 p) {
    vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash21(i), hash21(i + vec2(1, 0)), f.x), mix(hash21(i + vec2(0, 1)), hash21(i + vec2(1, 1)), f.x), f.y);
  }
`;

/** Vertex position with optional instancing (ShaderMaterial gets `instanceMatrix` for free). */
export const INSTANCED_POSITION = /* glsl */ `
  vec4 localPosition = vec4(position, 1.0);
  #ifdef USE_INSTANCING
    localPosition = instanceMatrix * localPosition;
  #endif
`;
