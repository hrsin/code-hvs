import * as THREE from 'three';
import { shared, GLSL_OUTPUT } from '../shared';
import { mulberry32 } from '../util';
import type { Part } from '../types';
import { ROOM } from '../layout';
import { TIERS, type Tier } from '../quality';

// Rain is a box of streaks that travels with the camera and wraps around it, so it is always
// raining wherever the camera goes without simulating a whole city of drops. All motion happens
// in the vertex shader; the CPU only moves one uniform per frame.

const MAX = TIERS.high.rain;

const vert = /* glsl */ `
uniform float uTime;
uniform vec3 uCam;
uniform vec3 uBox;
uniform vec3 uVel;
uniform float uLen;
uniform vec3 uRoomMin;
uniform vec3 uRoomMax;
attribute vec4 aDrop; // xyz = position in the box, w = speed jitter
attribute float aEnd;
varying float vA;
varying float vEnd;
void main(){
  vec3 p = aDrop.xyz;
  float speed = 0.85 + 0.3 * aDrop.w;
  p += uVel * uTime * speed;
  // wrap into a box centred on the camera
  vec3 rel = mod(p - uCam + uBox * 0.5, uBox) - uBox * 0.5;
  vec3 w = uCam + rel;
  w -= normalize(uVel) * uLen * speed * aEnd;
  vEnd = aEnd;
  // fade out near the box walls so wrapping never pops; fade far drops into the fog
  vec3 e = 1.0 - smoothstep(0.32, 0.5, abs(rel) / uBox);
  float d = length(rel);
  vA = e.x * e.y * e.z * smoothstep(2.5, 10.0, d);
  // it does not rain indoors
  if (all(greaterThan(w, uRoomMin)) && all(lessThan(w, uRoomMax))) vA = 0.0;
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
}
`;
const frag = /* glsl */ `
uniform float uIntensity;
uniform vec3 uColor;
varying float vA;
varying float vEnd;
void main(){
  float a = vA * (1.0 - vEnd * 0.85) * uIntensity;
  gl_FragColor = vec4(uColor * a, a);
  ${GLSL_OUTPUT}
}
`;

export interface RainPart extends Part {
  setIntensity(v: number): void;
}

export function createRain(tier: Tier): RainPart {
  const rng = mulberry32(77);
  const box = new THREE.Vector3(90, 70, 90);
  const drop = new Float32Array(MAX * 2 * 4);
  const end = new Float32Array(MAX * 2);
  const pos = new Float32Array(MAX * 2 * 3);
  for (let i = 0; i < MAX; i++) {
    const x = rng() * box.x;
    const y = rng() * box.y;
    const z = rng() * box.z;
    const s = rng();
    for (let k = 0; k < 2; k++) {
      drop.set([x, y, z, s], (i * 2 + k) * 4);
      end[i * 2 + k] = k;
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aDrop', new THREE.BufferAttribute(drop, 4));
  geo.setAttribute('aEnd', new THREE.BufferAttribute(end, 1));
  const mat = new THREE.ShaderMaterial({
    name: 'rain',
    vertexShader: vert,
    fragmentShader: frag,
    uniforms: {
      uTime: shared.uTime,
      uCam: { value: new THREE.Vector3() },
      uBox: { value: box },
      uVel: { value: new THREE.Vector3(2.2, -26, 1.2) },
      uLen: { value: 0.75 },
      uRoomMin: { value: new THREE.Vector3(ROOM.x0, ROOM.y - 0.2, ROOM.z0 + 0.05) },
      uRoomMax: { value: new THREE.Vector3(ROOM.x1, ROOM.y + ROOM.h + 0.2, ROOM.z1) },
      uIntensity: { value: 0.55 },
      uColor: { value: new THREE.Color(0.62, 0.72, 0.95) },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const lines = new THREE.LineSegments(geo, mat);
  lines.frustumCulled = false;
  lines.name = 'rain';
  lines.renderOrder = 5;

  const setTier = (t: Tier) => geo.setDrawRange(0, TIERS[t].rain * 2);
  setTier(tier);

  return {
    object: lines,
    setTier,
    setIntensity(v) {
      mat.uniforms.uIntensity.value = v;
      lines.visible = v > 0.001;
    },
    update({ camera }) {
      mat.uniforms.uCam.value.copy(camera.position);
    },
  };
}
