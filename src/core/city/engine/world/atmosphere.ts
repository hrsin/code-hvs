import * as THREE from 'three';
import { GLSL_COMMON, GLSL_OUTPUT, shared } from '../shared';
import { mulberry32 } from '../util';
import type { Part } from '../types';

// Things that are only light: rooftop searchlights sweeping the smog, blinking aircraft-warning
// lamps on the masts, and slow layers of haze hanging between the towers.

const pointVert = /* glsl */ `
uniform float uTime;
uniform float uScale;
attribute float aPhase;
varying float vOn;
void main(){
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  float blink = step(0.82, fract(uTime * 0.55 + aPhase));
  vOn = blink;
  gl_PointSize = uScale * (1.0 + 2.0 * blink) / max(-mv.z, 1.0);
  gl_Position = projectionMatrix * mv;
}
`;
const pointFrag = /* glsl */ `
varying float vOn;
void main(){
  vec2 p = gl_PointCoord * 2.0 - 1.0;
  float d = dot(p, p);
  float a = exp(-d * 5.0);
  if (a < 0.02) discard;
  vec3 col = vec3(1.0, 0.12, 0.08) * a * (0.15 + 5.0 * vOn);
  gl_FragColor = vec4(col, 1.0);
  ${GLSL_OUTPUT}
}
`;

const hazeVert = /* glsl */ `
varying vec2 vUv; varying vec3 vW;
void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }
`;
const hazeFrag = /* glsl */ `
${GLSL_COMMON}
uniform vec3 uTint;
uniform float uGain;
varying vec2 vUv; varying vec3 vW;
void main(){
  float n = fbm(vUv * vec2(5.0, 2.0) + vec2(uTime * 0.01, 0.0));
  float edge = smoothstep(0.0, 0.25, vUv.x) * smoothstep(1.0, 0.75, vUv.x) * smoothstep(0.0, 0.3, vUv.y) * smoothstep(1.0, 0.4, vUv.y);
  float d = length(vW - cameraPosition);
  float near = smoothstep(60.0, 260.0, d);
  gl_FragColor = vec4(uTint * n * edge * near * uGain * (1.0 - uDay), 1.0);
  ${GLSL_OUTPUT}
}
`;

const beamVert = /* glsl */ `
attribute vec3 aColor;
varying vec3 vColor; varying float vH; varying vec3 vN; varying vec3 vW;
void main(){
  vColor = aColor; vH = uv.y;
  vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0);
  vW = w.xyz;
  vN = normalize(mat3(modelMatrix * instanceMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;
const beamFrag = /* glsl */ `
${GLSL_COMMON}
uniform float uGain;
varying vec3 vColor; varying float vH; varying vec3 vN; varying vec3 vW;
void main(){
  vec3 V = normalize(cameraPosition - vW);
  float edge = pow(abs(dot(V, normalize(vN))), 2.0);
  // vH: 0 at the roof, 1 at the top. Fades out with height, with a soft start at the lamp.
  float a = edge * pow(1.0 - vH, 2.2) * smoothstep(0.0, 0.015, vH) * uGain * (1.0 - uDay);
  a *= 0.8 + 0.4 * noise2(vec2(vW.y * 0.05 - uTime * 0.3, vW.x * 0.02));
  float d = length(vW - cameraPosition);
  a *= exp(-pow(d * uFogDensity * 0.8, 1.6));
  gl_FragColor = vec4(vColor * a, 1.0);
  ${GLSL_OUTPUT}
}
`;

export function createAtmosphere(
  roofs: THREE.Vector3[],
  blinkers: THREE.Vector3[],
  seed: number,
): Part {
  const rng = mulberry32(seed ^ 0xa7);
  const group = new THREE.Group();
  group.name = 'atmosphere';

  // Showcase beams: slim columns of light standing on a few rooftops, some in crossed pairs.
  // Brightest at the roof, fading to nothing as they climb; they sway very slowly.
  const beams: {
    pivot: THREE.Object3D;
    speed: number;
    phase: number;
    tilt: number;
    yaw: number;
  }[] = [];
  const beamGeo = new THREE.CylinderGeometry(3.2, 0.45, 420, 16, 1, true).translate(0, 210, 0);
  const beamMat = new THREE.ShaderMaterial({
    name: 'showcaseBeam',
    vertexShader: beamVert,
    fragmentShader: beamFrag,
    uniforms: { ...shared, uGain: { value: 0.11 } },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  const beamCols = [
    new THREE.Color(0.45, 0.85, 1),
    new THREE.Color(1, 0.3, 0.8),
    new THREE.Color(0.7, 0.75, 1),
  ];
  roofs.slice(0, 8).forEach((r, i) => {
    const c = beamCols[i % beamCols.length];
    const pair = i % 3 === 0;
    for (let k = 0; k < (pair ? 2 : 1); k++) {
      const pivot = new THREE.Object3D();
      pivot.position.copy(r).add(new THREE.Vector3(pair ? (k ? 2 : -2) : 0, 0.5, 0));
      const g = beamGeo.clone();
      g.setAttribute(
        'aColor',
        new THREE.InstancedBufferAttribute(new Float32Array([c.r, c.g, c.b]), 3),
      );
      const inst = new THREE.InstancedMesh(g, beamMat, 1);
      inst.setMatrixAt(0, new THREE.Matrix4());
      inst.frustumCulled = false;
      inst.renderOrder = 3;
      pivot.add(inst);
      group.add(pivot);
      beams.push({
        pivot,
        speed: 0.05 + rng() * 0.07,
        phase: rng() * 6.28,
        tilt: pair ? 0.2 : 0.04 + rng() * 0.08,
        yaw: pair ? ((k ? 1 : -1) * Math.PI) / 2 : rng() * 6.28,
      });
    }
  });

  // Aircraft-warning lamps.
  const pos = new Float32Array(blinkers.length * 3);
  const phase = new Float32Array(blinkers.length);
  blinkers.forEach((b, i) => {
    pos.set([b.x, b.y, b.z], i * 3);
    phase[i] = rng();
  });
  const pg = new THREE.BufferGeometry();
  pg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  pg.setAttribute('aPhase', new THREE.BufferAttribute(phase, 1));
  const points = new THREE.Points(
    pg,
    new THREE.ShaderMaterial({
      name: 'blinkers',
      vertexShader: pointVert,
      fragmentShader: pointFrag,
      uniforms: { uTime: shared.uTime, uScale: { value: 900 } },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  points.frustumCulled = false;
  group.add(points);

  // Haze sheets between the towers: violet low, amber toward the horizon.
  const hazeGeo = new THREE.PlaneGeometry(1, 1);
  const sheets: [number, number, number, number, number, THREE.Color, number][] = [
    [0, 60, -620, 900, 110, new THREE.Color(0.1, 0.06, 0.2), 0.28],
    [0, 70, -1050, 1400, 160, new THREE.Color(0.3, 0.12, 0.05), 0.55],
    [0, 110, -1700, 2600, 300, new THREE.Color(0.35, 0.16, 0.06), 0.6],
    [0, 25, -300, 700, 60, new THREE.Color(0.05, 0.12, 0.22), 0.45],
  ];
  for (const [x, y, z, w, h, tint, gain] of sheets) {
    const m = new THREE.Mesh(
      hazeGeo,
      new THREE.ShaderMaterial({
        name: 'haze',
        vertexShader: hazeVert,
        fragmentShader: hazeFrag,
        uniforms: { ...shared, uTint: { value: tint }, uGain: { value: gain } },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    m.position.set(x, y, z);
    m.scale.set(w, h, 1);
    m.renderOrder = 2;
    group.add(m);
  }

  return {
    object: group,
    update({ t }) {
      for (const b of beams) {
        b.pivot.rotation.set(
          b.tilt + Math.sin(t * b.speed + b.phase) * 0.05,
          b.yaw + Math.sin(t * b.speed * 0.7 + b.phase) * 0.25,
          0,
          'YXZ',
        );
      }
    },
  };
}
