import * as THREE from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { GLSL_COMMON, GLSL_OUTPUT, shared } from '../shared';
import {
  AVENUE_HALF,
  FRONT,
  Z_STREET0,
  Z_PERIOD,
  STREET_HALF,
  ROAD_HALF,
  X_STREET0,
  X_PERIOD,
} from '../layout';
import type { Part } from '../types';
import type { Tier } from '../quality';

// The whole street level is ONE plane: road, lane paint, crosswalks, kerbs and sidewalks are
// drawn from world XZ using the same grid numbers as the buildings. It is a planar mirror; the
// mirror image is rippled by rain, smeared vertically like real wet asphalt, and only turns
// into a crisp reflection inside puddles.

const vert = /* glsl */ `
uniform mat4 textureMatrix;
varying vec4 vUv;
varying vec3 vW;
void main(){
  vUv = textureMatrix * vec4(position, 1.0);
  vW = (modelMatrix * vec4(position, 1.0)).xyz;
  gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0);
}
`;

const frag = /* glsl */ `
${GLSL_COMMON}
uniform sampler2D tDiffuse;
uniform vec3 color;
uniform float uReflect;
uniform float uRain;
uniform sampler2D uAsph; uniform sampler2D uAsphN; uniform sampler2D uAsphR; uniform vec2 uAsphInfo; // size, 1/lum
uniform sampler2D uPave; uniform sampler2D uPaveN; uniform sampler2D uPaveR; uniform vec2 uPaveInfo;
varying vec4 vUv;
varying vec3 vW;

// Expanding rings where drops hit puddles: returns a small normal perturbation.
vec2 ripples(vec2 p){
  vec2 acc = vec2(0.0);
  for (int k = 0; k < 2; k++){
    vec2 q = p * (k == 0 ? 1.6 : 2.3) + float(k) * 7.31;
    vec2 id = floor(q), f = fract(q) - 0.5;
    float h = hash12(id + float(k) * 3.7);
    float t = fract(uTime * (0.9 + h * 0.6) + h);
    vec2 o = vec2(hash12(id + 1.3), hash12(id + 5.7)) - 0.5;
    vec2 d = f - o * 0.5;
    float r = length(d);
    float ring = sin((r - t * 0.45) * 60.0) * smoothstep(0.0, 0.05, t * 0.45 - r + 0.05) * smoothstep(0.45 * t + 0.05, 0.45 * t - 0.02, r) * (1.0 - t);
    acc += normalize(d + 1e-4) * ring;
  }
  return acc * uRain;
}

void main(){
  vec2 p = vW.xz;
  float ax = abs(p.x);
  float zc = mod(p.y - ${Z_STREET0.toFixed(1)} + ${(Z_PERIOD / 2).toFixed(1)}, ${Z_PERIOD.toFixed(1)}) - ${(Z_PERIOD / 2).toFixed(1)};
  float dz = abs(zc);
  float xc = mod(ax - ${X_STREET0.toFixed(1)} + ${(X_PERIOD / 2).toFixed(1)}, ${X_PERIOD.toFixed(1)}) - ${(X_PERIOD / 2).toFixed(1)};
  float dx = ax > ${(FRONT + 38).toFixed(1)} ? abs(xc) : 1e3;

  bool road = ax < ${AVENUE_HALF.toFixed(1)} || dz < ${ROAD_HALF.toFixed(1)} || dx < ${ROAD_HALF.toFixed(1)};
  bool walk = !road && (ax < ${FRONT.toFixed(1)} || dz < ${STREET_HALF.toFixed(1)} || dx < ${STREET_HALF.toFixed(1)});

  float grain = noise2(p * 0.7);
  vec3 base;
  float rough;
  // Photo-scanned asphalt and paving, tiled at real size; their normals jitter the reflection.
  vec2 uvR = p / uAsphInfo.x;
  vec2 uvP = p / uPaveInfo.x;
  vec2 tN = (road ? texture2D(uAsphN, uvR).xy : texture2D(uPaveN, uvP).xy) * 2. - 1.;
  float tR = road ? texture2D(uAsphR, uvR).r : texture2D(uPaveR, uvP).r;
  if (road) {
    base = vec3(0.010, 0.011, 0.014) * texture2D(uAsph, uvR).rgb * uAsphInfo.y * (0.8 + 0.4 * grain);
    rough = mix(0.55, tR, 0.6);
    // lane paint on the avenue
    if (ax < ${AVENUE_HALF.toFixed(1)} && dz > ${STREET_HALF.toFixed(1)}) {
      float lane = abs(mod(ax + 2.15, 4.3) - 2.15);
      float dash = step(0.5, fract(p.y / 9.0));
      float paint = smoothstep(0.09, 0.05, lane) * dash * step(2.0, ax);
      paint += smoothstep(0.1, 0.06, abs(ax - 0.22));
      base = mix(base, vec3(0.16, 0.15, 0.12) * (ax < 0.5 ? vec3(1.3, 0.9, 0.4) : vec3(1.0)), paint * 0.9);
      rough -= paint * 0.2;
    }
    // crosswalk stripes either side of each intersection
    if (ax < ${AVENUE_HALF.toFixed(1)} && dz > ${STREET_HALF.toFixed(1)} + 0.6 && dz < ${STREET_HALF.toFixed(1)} + 4.2) {
      float stripe = step(0.5, fract(p.x / 1.3));
      base = mix(base, vec3(0.15), stripe * 0.85);
    }
    // stop line
    if (ax < ${AVENUE_HALF.toFixed(1)} && abs(dz - ${STREET_HALF.toFixed(1)} - 4.8) < 0.25) base = vec3(0.16);
  } else if (walk) {
    vec2 tile = abs(fract(p / 1.5) - 0.5);
    float seam = smoothstep(0.47, 0.5, max(tile.x, tile.y));
    base = vec3(0.022, 0.022, 0.026) * texture2D(uPave, uvP).rgb * uPaveInfo.y * (0.85 + 0.3 * grain) * (1.0 - 0.3 * seam);
    rough = mix(0.65, tR, 0.6);
    // kerb edge catches light
    float kerb = min(abs(ax - ${AVENUE_HALF.toFixed(1)}), min(abs(dz - ${ROAD_HALF.toFixed(1)}), abs(dx - ${ROAD_HALF.toFixed(1)})));
    base += vec3(0.03) * smoothstep(0.18, 0.0, kerb);
  } else {
    // plazas and building bases: large stone slabs
    vec2 tile = abs(fract(p / 4.0) - 0.5);
    float seam = smoothstep(0.48, 0.5, max(tile.x, tile.y));
    base = vec3(0.018, 0.018, 0.024) * texture2D(uPave, uvP * 0.45).rgb * uPaveInfo.y * (0.85 + 0.3 * grain) * (1.0 - 0.6 * seam);
    rough = 0.45;
  }

  float puddle = smoothstep(0.52, 0.66, fbm(p * 0.09 + 3.0)) * (road ? 1.0 : 0.6);
  vec3 col = base * (1.0 - 0.35 * puddle);
  // Day: the street has mostly dried out; the paint is white again and the puddles that are left hold the sky.
  if (uDay > 0.001) {
    puddle = mix(puddle, smoothstep(0.62, 0.70, fbm(p * 0.09 + 3.0)) * (road ? 0.85 : 0.35), uDay);
    vec3 alb = min(base * (road ? 9.5 : 12.5), vec3(0.62));
    col = mix(col, alb * (1.0 - 0.45 * puddle) * daylight(vW, vec3(0.0, 1.0, 0.0)), uDay);
  }
  if (uReflect > 0.5) {
    vec2 uv = vUv.xy / vUv.w;
    vec2 n = ripples(p) * puddle * (1.0 - uDay) * 0.012 + tN * 0.006 * (1.0 - puddle);
    float blur = mix(rough * 0.03, 0.002, puddle);
    vec3 refl = vec3(0.0);
    for (int i = -3; i <= 3; i++) {
      refl += texture2D(tDiffuse, uv + n + vec2(0.0, float(i) * blur)).rgb;
    }
    refl /= 7.0;
    vec3 V = normalize(cameraPosition - vW);
    float fres = 0.08 + 0.92 * pow(1.0 - max(V.y, 0.0), 4.0);
    float k = mix(0.42, 0.95, puddle) * fres;
    k = mix(k, (0.10 + 0.9 * puddle) * fres, uDay); // dry ground only glints at grazing angles
    col += refl * k * color;
  } else {
    // Low tier: no mirror pass. Fake the neon sheen as soft coloured streaks.
    float streak = noise2(vec2(p.x * 0.35, p.y * 0.03 - uTime * 0.02));
    col += mix(vec3(0.5, 0.1, 0.45), vec3(0.1, 0.45, 0.55), streak) * 0.05 * (0.4 + puddle);
  }
  col = applyFog(col, vW);
  gl_FragColor = vec4(col, 1.0);
  ${GLSL_OUTPUT}
}
`;

export interface GroundPart extends Part {
  resize(w: number, h: number): void;
  /** the next draws only show this part of the screen (px from the bottom left): reflect no more than that */
  only(area: { x: number; y: number; w: number; h: number } | null): void;
}

export function createGround(tier: Tier): GroundPart {
  const shader = {
    name: 'wetStreet',
    uniforms: {
      ...shared,
      color: { value: new THREE.Color(1, 1, 1) },
      tDiffuse: { value: null },
      textureMatrix: { value: null },
      uReflect: { value: 1 },
      uRain: { value: 1 },
      uAsph: { value: null },
      uAsphN: { value: null },
      uAsphR: { value: null },
      uAsphInfo: { value: new THREE.Vector2(3, 1) },
      uPave: { value: null },
      uPaveN: { value: null },
      uPaveR: { value: null },
      uPaveInfo: { value: new THREE.Vector2(1.8, 1) },
    },
    vertexShader: vert,
    fragmentShader: frag,
  };
  const size = 6000;
  const geo = new THREE.PlaneGeometry(size, size);
  const reflector = new Reflector(geo, {
    shader,
    color: 0xffffff,
    textureWidth: 512,
    textureHeight: 512,
    clipBias: 0.002,
    multisample: 0,
  });
  reflector.rotation.x = -Math.PI / 2;
  reflector.position.set(0, 0, -700);
  reflector.name = 'ground';
  const mat = reflector.material as THREE.ShaderMaterial;
  // Uniforms were cloned by Reflector: re-link the shared ones so time/fog keep updating.
  Object.assign(mat.uniforms, shared);

  let scale = 0.5;
  let w = 1;
  let h = 1;
  const applyTier = (t: Tier) => {
    scale = t === 'high' ? 0.5 : t === 'medium' ? 0.33 : 0;
    mat.uniforms.uReflect.value = scale > 0 ? 1 : 0;
    const self = reflector as unknown as { onBeforeRender: unknown };
    if (scale === 0) {
      if (!disabled) {
        saved = self.onBeforeRender;
        self.onBeforeRender = () => {};
        disabled = true;
      }
    } else if (disabled) {
      self.onBeforeRender = saved;
      disabled = false;
    }
    resize(w, h);
  };
  let saved: unknown = null;
  let disabled = false;
  const resize = (nw: number, nh: number) => {
    w = nw;
    h = nh;
    if (scale > 0)
      reflector
        .getRenderTarget()
        .setSize(Math.max(2, Math.round(w * scale)), Math.max(2, Math.round(h * scale)));
  };
  applyTier(tier);

  return {
    object: reflector,
    resize,
    only(area) {
      const rt = reflector.getRenderTarget();
      rt.scissorTest = area !== null;
      if (!area) return (rt.scissor.set(0, 0, rt.width, rt.height), undefined);
      // the reflection is stored mirrored left to right; the ripples reach a little past the area
      const pad = 0.06 * rt.height;
      const x = rt.width - (area.x + area.w) * scale - pad;
      rt.scissor.set(
        Math.floor(x),
        Math.floor(area.y * scale - pad),
        Math.ceil(area.w * scale + pad * 2),
        Math.ceil(area.h * scale + pad * 2),
      );
    },
    setTier: applyTier,
    dispose: () => reflector.dispose(),
  };
}
