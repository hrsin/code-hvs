import * as THREE from 'three';

// Uniform objects shared *by reference* across every custom material, so time, fog and the
// neon intensity are set once per frame and every shader sees them.
export const shared = {
  uTime: { value: 0 },
  uFogColor: { value: new THREE.Color('#0b0716') },
  uHorizonColor: { value: new THREE.Color('#3a1a12') },
  uFogDensity: { value: 0.00105 },
  uNeon: { value: 1 },
  // Day mode (see daylight.ts): the blend, the sun and the sky's light, and the sun's baked shadow map.
  uDay: { value: 0 },
  uSunDir: { value: new THREE.Vector3(-0.122, 0.809, 0.575).normalize() },
  uSunCol: { value: new THREE.Color(0, 0, 0) },
  uSkyAmb: { value: new THREE.Color(0, 0, 0) },
  uSunMap: { value: null as THREE.Texture | null },
  uSunMat: { value: new THREE.Matrix4() },
  uSunTexel: { value: 1 / 4096 },
};

export type Shared = typeof shared;

export const COLORS = {
  cyan: new THREE.Color('#19f0ff'),
  magenta: new THREE.Color('#ff2bd6'),
  violet: new THREE.Color('#8a4dff'),
  amber: new THREE.Color('#ff9a3c'),
  red: new THREE.Color('#ff2a3a'),
  lime: new THREE.Color('#b6ff3a'),
  ivory: new THREE.Color('#efe9dc'),
} as const;

export const NEON_LIST = [
  COLORS.cyan,
  COLORS.magenta,
  COLORS.violet,
  COLORS.amber,
  COLORS.red,
  COLORS.cyan,
  COLORS.amber,
];

/** sunVis(world position, world normal): 0 in shadow to 1 in sun; 1 outside the baked area. */
export const SUN_SHADOW_GLSL = /* glsl */ `
uniform highp sampler2D uSunMap;
uniform mat4 uSunMat;
uniform float uSunTexel;
float sunVis(vec3 wp, vec3 n){
  vec3 s = (uSunMat * vec4(wp + n * 0.55, 1.)).xyz;
  if (s.x < .004 || s.y < .004 || s.x > .996 || s.y > .996 || s.z > 1.) return 1.;
  // 3x3 taps, each weighted by where the point falls in its texel: soft, stable edges
  vec2 t = s.xy / uSunTexel - .5;
  vec2 f = fract(t);
  vec2 b = (floor(t) + .5) * uSunTexel;
  float z = s.z - .00012;
  float acc = 0.;
  for (int j = -1; j <= 2; j++) for (int i = -1; i <= 2; i++) {
    float wx = i == -1 ? 1. - f.x : i == 2 ? f.x : 1.;
    float wy = j == -1 ? 1. - f.y : j == 2 ? f.y : 1.;
    acc += wx * wy * step(z, textureLod(uSunMap, b + vec2(i, j) * uSunTexel, 0.).r);
  }
  return acc / 9.;
}
`;

// GLSL helpers prepended to custom shaders.
export const GLSL_COMMON = /* glsl */ `
uniform float uTime;
uniform vec3 uFogColor;
uniform vec3 uHorizonColor;
uniform float uFogDensity;
uniform float uNeon;
uniform float uDay;
uniform vec3 uSunDir;
uniform vec3 uSunCol;
uniform vec3 uSkyAmb;
${SUN_SHADOW_GLSL}

float hash11(float p){ p = fract(p * .1031); p *= p + 33.33; p *= p + p; return fract(p); }
float hash12(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float noise2(vec2 p){
  vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3. - 2. * f);
  return mix(mix(hash12(i), hash12(i + vec2(1,0)), u.x), mix(hash12(i + vec2(0,1)), hash12(i + vec2(1,1)), u.x), u.y);
}
float fbm(vec2 p){ float a = .5, s = 0.; for(int i = 0; i < 4; i++){ s += a * noise2(p); p *= 2.03; a *= .5; } return s; }

// What daylight adds to a surface of albedo 1: the sun (shadowed by the baked map) and the sky, which the street
// canyons see less of than the roofs do.
vec3 daylight(vec3 wp, vec3 n){
  if (uDay < .001) return vec3(0.);
  float ndl = max(dot(n, uSunDir), 0.);
  float vis = ndl > 0. ? sunVis(wp, n) : 0.;
  float open = mix(.75, 1., smoothstep(0., 130., wp.y));
  vec3 amb = mix(vec3(.30, .25, .20) * uDay, uSkyAmb, n.y * .5 + .5) * open;
  return uSunCol * ndl * vis + amb;
}
// The air's colour along a direction: by day it brightens toward the sun.
vec3 airColor(vec3 dir, float horizon){
  vec3 c = mix(uFogColor, uHorizonColor, horizon * 0.75);
  return c + uSunCol * pow(max(dot(dir, uSunDir), 0.), 5.) * 0.16;
}

// Height fog: denser near the street, thinner above the towers; amber toward the horizon.
vec3 applyFog(vec3 col, vec3 wp){
  vec3 d = wp - cameraPosition;
  float dist = length(d);
  float hf = exp(-max(wp.y, 0.) * 0.0045);
  float f = 1. - exp(-pow(dist * uFogDensity, 1.6) * (0.55 + 1.1 * hf));
  float horizon = smoothstep(0.35, 0.0, abs(d.y) / max(dist, 1.)) * smoothstep(300., 1400., dist);
  vec3 fc = airColor(d / max(dist, 1e-3), horizon);
  return mix(col, fc, clamp(f, 0., 1.));
}
`;

export const GLSL_OUTPUT = /* glsl */ `
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
`;
