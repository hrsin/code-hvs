import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { crossStreetZ, AVENUE_HALF, STREET_HALF, CITY_Z_MIN, FRONT } from '../layout';
import { GLSL_COMMON, GLSL_OUTPUT, shared } from '../shared';
import { signalState } from './traffic';
import { mulberry32 } from '../util';
import type { Part } from '../types';

// Street furniture along the avenue: lamp posts with soft light cones in the rain, traffic
// signals that run the same cycle the cars obey, and pedestrians under glowing umbrellas.

const coneVert = /* glsl */ `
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
const coneFrag = /* glsl */ `
${GLSL_COMMON}
uniform float uGain;
varying vec3 vColor; varying float vH; varying vec3 vN; varying vec3 vW;
void main(){
  vec3 V = normalize(cameraPosition - vW);
  float edge = pow(abs(dot(V, normalize(vN))), 1.5);
  float a = edge * pow(vH, 1.4) * uGain * (1.0 - uDay);
  // rain sparkle inside the beam
  a *= 0.75 + 0.5 * noise2(vec2(vW.x * 3.0 + vW.z * 3.0, vW.y * 0.6 + uTime * 9.0));
  float d = length(vW - cameraPosition);
  a *= exp(-pow(d * uFogDensity, 1.6));
  gl_FragColor = vec4(vColor * a, 1.0);
  ${GLSL_OUTPUT}
}
`;

export function coneMaterial(gain: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    name: 'lightCone',
    vertexShader: coneVert,
    fragmentShader: coneFrag,
    uniforms: { ...shared, uGain: { value: gain } },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
}

const umbrellaFrag = /* glsl */ `
${GLSL_COMMON}
varying vec3 vColor; varying float vH; varying vec3 vN; varying vec3 vW;
void main(){
  // glowing rim and shaft, dark canopy
  float rim = smoothstep(0.82, 0.98, vH);
  vec3 col = vec3(0.01) + vColor * (rim * 3.5 + 0.18) * (1.0 - 0.8 * uDay) + vColor * 0.5 * daylight(vW, vec3(0.0, 1.0, 0.0));
  col = applyFog(col, vW);
  gl_FragColor = vec4(col, 1.0);
  ${GLSL_OUTPUT}
}
`;

export function createStreet(seed: number): Part {
  const rng = mulberry32(seed ^ 0x51ee7);
  const group = new THREE.Group();
  group.name = 'street';
  const o = new THREE.Object3D();
  const poleMat = new THREE.MeshStandardMaterial({
    color: '#202330',
    metalness: 0.8,
    roughness: 0.45,
  });

  // ---------- lamps ----------
  const lampMs: THREE.Matrix4[] = [];
  const coneMs: THREE.Matrix4[] = [];
  const coneCols: number[] = [];
  const headMs: THREE.Matrix4[] = [];
  for (let z = 40; z > CITY_Z_MIN; z -= 32) {
    for (const side of [-1, 1]) {
      const x = side * (AVENUE_HALF + 0.9);
      o.position.set(x, 0, z + side * 8);
      o.rotation.set(0, side > 0 ? Math.PI : 0, 0);
      o.scale.setScalar(1);
      o.updateMatrix();
      lampMs.push(o.matrix.clone());
      const hx = x - side * 2.6;
      o.position.set(hx, 8.1, z + side * 8);
      o.rotation.set(0, 0, 0);
      o.updateMatrix();
      headMs.push(o.matrix.clone());
      o.position.set(hx, 0, z + side * 8);
      o.updateMatrix();
      coneMs.push(o.matrix.clone());
      const warm = rng() < 0.4;
      coneCols.push(...(warm ? [1.0, 0.62, 0.3] : [0.55, 0.8, 1.0]));
    }
  }
  const pole = new THREE.CylinderGeometry(0.11, 0.16, 8.4, 6).translate(0, 4.2, 0);
  const arm = new THREE.BoxGeometry(0.12, 0.12, 2.8).rotateY(Math.PI / 2).translate(-1.3, 8.3, 0);
  const lampGeo = mergeGeometries([pole.toNonIndexed(), arm.toNonIndexed()])!;
  const lamps = new THREE.InstancedMesh(lampGeo, poleMat, lampMs.length);
  lampMs.forEach((m, i) => lamps.setMatrixAt(i, m));
  const lampOn = new THREE.Color(4, 4, 4.4);
  const lampOff = new THREE.Color(0.5, 0.52, 0.55);
  const headMat = new THREE.MeshBasicMaterial({ color: lampOn.clone(), toneMapped: false });
  const heads = new THREE.InstancedMesh(
    new THREE.BoxGeometry(1.1, 0.12, 0.45),
    headMat,
    headMs.length,
  );
  headMs.forEach((m, i) => heads.setMatrixAt(i, m));
  const coneGeo = new THREE.CylinderGeometry(0.4, 3.6, 8.0, 18, 1, true).translate(0, 4.0, 0);
  // uv.y = 1 at the top of a CylinderGeometry: bright at the lamp, fading toward the ground.
  const cones = new THREE.InstancedMesh(coneGeo, coneMaterial(0.32), coneMs.length);
  coneMs.forEach((m, i) => cones.setMatrixAt(i, m));
  coneGeo.setAttribute('aColor', new THREE.InstancedBufferAttribute(new Float32Array(coneCols), 3));
  for (const m of [lamps, heads, cones]) {
    m.computeBoundingSphere();
    group.add(m);
  }
  cones.renderOrder = 4;

  // ---------- signals ----------
  const sigPoles: THREE.Matrix4[] = [];
  const sigLights: { axis: 0 | 1; m: THREE.Matrix4; slot: 0 | 1 | 2 }[] = [];
  for (let k = 0; crossStreetZ(k) > CITY_Z_MIN; k++) {
    const zc = crossStreetZ(k);
    for (const [sx, sz] of [
      [-1, -1],
      [1, 1],
      [-1, 1],
      [1, -1],
    ] as const) {
      const x = sx * (AVENUE_HALF + 0.7);
      const z = zc + sz * (STREET_HALF + 0.4);
      o.position.set(x, 0, z);
      o.rotation.set(0, 0, 0);
      o.updateMatrix();
      sigPoles.push(o.matrix.clone());
      // The avenue head faces oncoming avenue traffic; the cross head faces the cross street.
      for (const axis of [0, 1] as const) {
        for (const slot of [0, 1, 2] as const) {
          if (axis === 0) o.position.set(x, 5.6 - slot * 0.42, z + sz * 0.25);
          else o.position.set(x + sx * 0.25, 4.2 - slot * 0.42, z);
          o.updateMatrix();
          sigLights.push({ axis, slot, m: o.matrix.clone() });
        }
      }
    }
  }
  const sigPole = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.1, 0.12, 6.2, 6).translate(0, 3.1, 0),
    poleMat,
    sigPoles.length,
  );
  sigPoles.forEach((m, i) => sigPole.setMatrixAt(i, m));
  const lightGeo = new THREE.SphereGeometry(0.16, 8, 6);
  const sigMesh = new THREE.InstancedMesh(
    lightGeo,
    new THREE.MeshBasicMaterial({ toneMapped: false }),
    sigLights.length,
  );
  sigLights.forEach((s, i) => sigMesh.setMatrixAt(i, s.m));
  const off = new THREE.Color(0.03, 0.03, 0.03);
  const lit = [
    new THREE.Color(0.2, 5, 1.6),
    new THREE.Color(5, 2.6, 0.2),
    new THREE.Color(6, 0.3, 0.2),
  ];
  let lastKey = '';
  const paintSignals = (t: number) => {
    const a = signalState(0, t);
    const b = signalState(1, t);
    const key = `${a}${b}`;
    if (key === lastKey) return;
    lastKey = key;
    sigLights.forEach((s, i) => {
      const st = s.axis === 0 ? a : b;
      // slot 0 = red (top), 1 = amber, 2 = green
      const on =
        (st === 2 && s.slot === 0) || (st === 1 && s.slot === 1) || (st === 0 && s.slot === 2);
      sigMesh.setColorAt(i, on ? lit[2 - s.slot] : off);
    });
    if (sigMesh.instanceColor) sigMesh.instanceColor.needsUpdate = true;
  };
  paintSignals(0);
  for (const m of [sigPole, sigMesh]) {
    m.computeBoundingSphere();
    group.add(m);
  }

  // ---------- pedestrians ----------
  const N = 160;
  interface Walker {
    x: number;
    z: number;
    v: number;
    phase: number;
  }
  const walkers: Walker[] = [];
  for (let i = 0; i < N; i++) {
    const side = rng() < 0.5 ? -1 : 1;
    walkers.push({
      x: side * (AVENUE_HALF + 1.6 + rng() * (FRONT - AVENUE_HALF - 2.4)),
      z: 60 - rng() * 1000,
      v: (0.9 + rng() * 0.8) * (rng() < 0.5 ? 1 : -1),
      phase: rng() * 10,
    });
  }
  const bodyGeo = new THREE.CapsuleGeometry(0.24, 1.1, 3, 8).translate(0, 0.8, 0);
  const bodies = new THREE.InstancedMesh(
    bodyGeo,
    new THREE.MeshStandardMaterial({ color: '#15161c', roughness: 0.8 }),
    N,
  );
  const canopy = new THREE.ConeGeometry(0.62, 0.28, 14, 1, true).translate(0, 2.05, 0);
  const shaft = new THREE.CylinderGeometry(0.02, 0.02, 0.9, 4).translate(0, 1.55, 0);
  // uv.y on the cone: 1 at the tip, 0 at the rim — flip so the rim glows; the shaft glows fully.
  const cuv = canopy.getAttribute('uv') as THREE.BufferAttribute;
  for (let i = 0; i < cuv.count; i++) cuv.setY(i, 1 - cuv.getY(i));
  const suv = shaft.getAttribute('uv') as THREE.BufferAttribute;
  for (let i = 0; i < suv.count; i++) suv.setY(i, 1);
  const umbGeo = mergeGeometries([canopy.toNonIndexed(), shaft.toNonIndexed()])!;
  const umbCol = new Float32Array(N * 3);
  const ucols = [
    [0.1, 0.9, 1.0],
    [1.0, 0.2, 0.8],
    [1.0, 0.5, 0.15],
    [0.6, 0.3, 1.0],
  ];
  for (let i = 0; i < N; i++) umbCol.set(ucols[Math.floor(rng() * ucols.length)], i * 3);
  umbGeo.setAttribute('aColor', new THREE.InstancedBufferAttribute(umbCol, 3));
  const umbMat = new THREE.ShaderMaterial({
    name: 'umbrella',
    vertexShader: coneVert,
    fragmentShader: umbrellaFrag,
    uniforms: { ...shared },
    side: THREE.DoubleSide,
  });
  const umbrellas = new THREE.InstancedMesh(umbGeo, umbMat, N);
  for (const m of [bodies, umbrellas]) {
    m.frustumCulled = false;
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    group.add(m);
  }

  let people = N;
  let dayK = 0;
  let near = false;
  return {
    object: group,
    day(d) {
      dayK = d;
      // the lamps go out halfway to day (with their light cones), and the umbrellas fold away with the rain
      headMat.color.lerpColors(lampOn, lampOff, Math.min(1, d * 2));
      cones.visible = d < 0.99;
      umbrellas.visible = near && d < 0.97;
    },
    setTier(t) {
      people = t === 'high' ? N : t === 'medium' ? 100 : 40;
    },
    update({ dt, t, street }) {
      paintSignals(t);
      // Pedestrians only matter near street level; skip the work from the sky.
      const show = (near = street > 0.05);
      bodies.visible = show;
      umbrellas.visible = show && dayK < 0.97;
      if (!show) return;
      for (let i = 0; i < people; i++) {
        const w = walkers[i];
        w.z += w.v * dt;
        // Walkers keep to a band that starts 0.7 m inside the kerb furniture (lamps, signals), so
        // they never pass through a pole; the band ends before the shop fronts.
        if (w.z > 60) w.z = -940;
        if (w.z < -940) w.z = 60;
        const bob = Math.abs(Math.sin(t * 5.2 + w.phase)) * 0.05;
        const sway = Math.sin(t * 2.6 + w.phase) * 0.06;
        o.position.set(w.x + sway, bob, w.z);
        o.rotation.set(0, w.v > 0 ? 0 : Math.PI, 0);
        o.scale.setScalar(1);
        o.updateMatrix();
        bodies.setMatrixAt(i, o.matrix);
        // folded away they are only hidden: the day/night brush may open them
        if (dayK > 0 && dayK < 0.97) {
          o.scale.set(Math.max(0.001, 1 - dayK), 1, Math.max(0.001, 1 - dayK));
          o.updateMatrix();
        }
        umbrellas.setMatrixAt(i, o.matrix);
      }
      bodies.count = umbrellas.count = people;
      bodies.instanceMatrix.needsUpdate = true;
      umbrellas.instanceMatrix.needsUpdate = true;
    },
  };
}
