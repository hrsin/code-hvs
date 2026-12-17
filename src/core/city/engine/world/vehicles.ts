import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { GLSL_COMMON, GLSL_OUTPUT, shared } from '../shared';

// Shared vehicle geometry: one sleek hull used by both flying and ground traffic, plus a light
// streak material for trails. Forward is +Z in model space.

export function hullGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const body = new THREE.BoxGeometry(1.9, 0.55, 4.6);
  body.translate(0, 0.55, 0);
  parts.push(body);
  const cabin = new THREE.BoxGeometry(1.5, 0.45, 2.1);
  cabin.translate(0, 1.02, -0.35);
  parts.push(cabin);
  const nose = new THREE.CylinderGeometry(0.28, 0.28, 1.9, 6);
  nose.rotateZ(Math.PI / 2);
  nose.translate(0, 0.5, 2.3);
  parts.push(nose);
  const fin = new THREE.BoxGeometry(2.3, 0.12, 0.7);
  fin.translate(0, 0.95, -2.1);
  parts.push(fin);
  const g = mergeGeometries(parts.map((p) => p.toNonIndexed()))!;
  parts.forEach((p) => p.dispose());
  g.computeVertexNormals();
  return g;
}

/** Two small light boxes at the front and two at the rear; the material is coloured per instance. */
export function lightsGeometry(): { head: THREE.BufferGeometry; tail: THREE.BufferGeometry } {
  const mk = (z: number, w: number) => {
    const a = new THREE.BoxGeometry(w, 0.12, 0.1).translate(-0.62, 0.62, z);
    const b = new THREE.BoxGeometry(w, 0.12, 0.1).translate(0.62, 0.62, z);
    const g = mergeGeometries([a, b])!;
    a.dispose();
    b.dispose();
    return g;
  };
  return { head: mk(2.32, 0.5), tail: mk(-2.32, 0.7) };
}

const trailVert = /* glsl */ `
attribute vec3 aColor;
varying vec2 vUv;
varying vec3 vColor;
varying vec3 vW;
void main(){
  vUv = uv;
  vColor = aColor;
  vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0);
  vW = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;
const trailFrag = /* glsl */ `
${GLSL_COMMON}
varying vec2 vUv;
varying vec3 vColor;
varying vec3 vW;
void main(){
  float along = pow(vUv.y, 2.2);
  float across = 1.0 - abs(vUv.x * 2.0 - 1.0);
  float a = along * across * across;
  vec3 col = vColor * a * 2.2 * (1.0 - 0.7 * uDay);
  // the fog eats trails like everything else
  float d = length(vW - cameraPosition);
  col *= exp(-pow(d * uFogDensity, 1.6) * 0.9);
  gl_FragColor = vec4(col, 1.0);
  ${GLSL_OUTPUT}
}
`;

/** A cross of two quads (flat + upright) stretching backward from z=0 to z=-1. */
export function trailGeometry(): THREE.BufferGeometry {
  const a = new THREE.PlaneGeometry(1, 1).translate(0, -0.5, 0).rotateX(Math.PI / 2);
  const b = new THREE.PlaneGeometry(1, 1)
    .translate(0, -0.5, 0)
    .rotateX(Math.PI / 2)
    .rotateZ(Math.PI / 2);
  const g = mergeGeometries([a, b])!;
  a.dispose();
  b.dispose();
  return g;
}

export function trailMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    name: 'trail',
    vertexShader: trailVert,
    fragmentShader: trailFrag,
    uniforms: { ...shared },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
}

export const hullMaterial = (): THREE.MeshStandardMaterial =>
  new THREE.MeshStandardMaterial({
    color: '#2a2d38',
    metalness: 0.85,
    roughness: 0.32,
    envMapIntensity: 1,
  });

/** The flying car's paint: white vertices take the instance's colour, the dark ones (glass, trim) stay dark. */
export const flyerMaterial = (): THREE.MeshStandardMaterial =>
  new THREE.MeshStandardMaterial({
    color: '#ffffff',
    vertexColors: true,
    side: THREE.DoubleSide,
    metalness: 0.6,
    roughness: 0.28,
    envMapIntensity: 1.2,
  });

/** Its lamps: two slim bars at the nose, one full-width bar at the back, and a glow under each pod. */
export function flyerLights(): { head: THREE.BufferGeometry; tail: THREE.BufferGeometry } {
  const bar = (x: number, y: number, z: number, w: number, h: number, d: number) =>
    new THREE.BoxGeometry(w, h, d).translate(x, y, z);
  const join = (l: THREE.BufferGeometry[]) => {
    const g = mergeGeometries(l)!;
    l.forEach((p) => p.dispose());
    return g;
  };
  return {
    head: join([bar(-0.58, 0.05, 2.62, 0.42, 0.07, 0.08), bar(0.58, 0.05, 2.62, 0.42, 0.07, 0.08)]),
    tail: join([bar(0, 0.12, -2.46, 1.35, 0.07, 0.08)]),
  };
}
