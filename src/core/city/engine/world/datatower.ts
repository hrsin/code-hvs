import * as THREE from 'three';
import { GLSL_COMMON, GLSL_OUTPUT, shared } from '../shared';
import { SITES } from '../layout';
import { mulberry32 } from '../util';
import type { Part } from '../types';

// The skills landmark: a tower whose facade is a circuit board. Traces are drawn once into a
// canvas (R = copper, G = a per-trace phase); the shader sends signal pulses up every trace.
// Data streams arc from it to its neighbours as tubes with packets running along them.

function traceCanvas(seed: number): HTMLCanvasElement {
  const rng = mulberry32(seed);
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 2048;
  const g = c.getContext('2d')!;
  g.fillStyle = '#000';
  g.fillRect(0, 0, c.width, c.height);
  g.lineCap = 'round';
  g.lineJoin = 'round';
  const grid = 16;
  for (let i = 0; i < 150; i++) {
    let x = Math.floor(rng() * (c.width / grid)) * grid;
    let y = c.height - Math.floor(rng() * 12) * grid;
    const phase = Math.floor(rng() * 255);
    g.strokeStyle = `rgb(255,${phase},0)`;
    g.lineWidth = rng() < 0.2 ? 5 : 2.5;
    g.beginPath();
    g.moveTo(x, y);
    const steps = 20 + Math.floor(rng() * 70);
    for (let s = 0; s < steps; s++) {
      const r = rng();
      if (r < 0.62) y -= grid;
      else if (r < 0.81) {
        x += grid;
        y -= grid;
      } else {
        x -= grid;
        y -= grid;
      }
      x = Math.max(grid, Math.min(c.width - grid, x));
      g.lineTo(x, y);
      if (y < 0) break;
    }
    g.stroke();
    // via at the end of the trace
    g.fillStyle = `rgb(255,${phase},0)`;
    g.beginPath();
    g.arc(x, y, 5, 0, Math.PI * 2);
    g.fill();
  }
  // chips: dark pads with a bright outline
  for (let i = 0; i < 14; i++) {
    const w = 48 + Math.floor(rng() * 4) * 16;
    const h = 32 + Math.floor(rng() * 4) * 16;
    const x = Math.floor(rng() * (c.width - w));
    const y = Math.floor(rng() * (c.height - h));
    g.fillStyle = '#000';
    g.fillRect(x, y, w, h);
    g.strokeStyle = 'rgb(140,0,0)';
    g.lineWidth = 3;
    g.strokeRect(x, y, w, h);
  }
  return c;
}

const vert = /* glsl */ `
varying vec2 vUv; varying vec3 vW; varying vec3 vN;
void main(){ vUv = uv; vN = normal; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }
`;
const frag = /* glsl */ `
${GLSL_COMMON}
uniform sampler2D uTraces;
uniform float uPhase;
uniform float uHover;
uniform vec3 uColA; uniform vec3 uColB;
varying vec2 vUv; varying vec3 vW; varying vec3 vN;
void main(){
  vec3 n = normalize(vN);
  vec3 base = vec3(0.012, 0.016, 0.02) + vec3(0.045, 0.105, 0.095) * daylight(vW, n); // circuit-board green by day
  if (abs(n.y) > 0.5) { gl_FragColor = vec4(applyFog(base, vW), 1.0); ${GLSL_OUTPUT} return; }
  vec2 uv = vec2(vUv.x, vUv.y * 2.0);
  vec4 tr = texture2D(uTraces, fract(uv));
  float copper = tr.r;
  float phase = tr.g;
  float p = fract(vUv.y * 3.0 - uPhase * 0.09 + phase * 7.0);
  float pulse = smoothstep(0.0, 0.03, p) * smoothstep(0.12, 0.03, p);
  vec3 c = mix(uColA, uColB, step(0.5, fract(phase * 3.0)));
  vec3 col = base + c * copper * (0.12 + 3.2 * pulse) * uNeon;
  col += vec3(0.5, 0.36, 0.16) * copper * 0.5 * daylight(vW, n); // copper in the sun
  col += uColA * 0.25 * uHover * copper;
  gl_FragColor = vec4(applyFog(col, vW), 1.0);
  ${GLSL_OUTPUT}
}
`;

const streamFrag = /* glsl */ `
${GLSL_COMMON}
uniform vec3 uColor; uniform float uPhase;
varying vec2 vUv; varying vec3 vW; varying vec3 vN;
void main(){
  float pk = fract(vUv.x * 18.0 - uPhase * 0.35);
  float packet = smoothstep(0.0, 0.05, pk) * smoothstep(0.25, 0.05, pk);
  float core = 0.25 + 2.8 * packet;
  vec3 col = uColor * core;
  float d = length(vW - cameraPosition);
  col *= exp(-pow(d * uFogDensity, 1.6));
  gl_FragColor = vec4(col, 1.0);
  ${GLSL_OUTPUT}
}
`;

export function createDataTower(): Part & { anchor: THREE.Vector3; setHover(v: number): void } {
  const { x, z, w, h } = SITES.datatower;
  const group = new THREE.Group();
  group.name = 'data-tower';
  const tex = new THREE.CanvasTexture(traceCanvas(4242));
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  const speed = { value: 1 };
  const hover = { value: 0 };
  const phase = { value: 0 };
  const mat = new THREE.ShaderMaterial({
    name: 'pcb',
    vertexShader: vert,
    fragmentShader: frag,
    uniforms: {
      ...shared,
      uTraces: { value: tex },
      uPhase: phase,
      uHover: hover,
      uColA: { value: new THREE.Color(0.1, 0.95, 1.0) },
      uColB: { value: new THREE.Color(0.75, 1.0, 0.25) },
    },
  });
  const tower = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), mat);
  tower.position.set(x, h / 2, z);
  group.add(tower);
  // crown: a stepped top with a glowing ring
  const crownMat = new THREE.MeshStandardMaterial({
    color: '#12141b',
    metalness: 0.8,
    roughness: 0.4,
  });
  const crown = new THREE.Mesh(new THREE.BoxGeometry(w * 0.7, 18, w * 0.7), crownMat);
  crown.position.set(x, h + 9, z);
  group.add(crown);
  const ringMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0.3, 3.0, 3.4),
    toneMapped: false,
  });
  for (const yy of [h + 0.4, h + 18.2]) {
    const ring = new THREE.Mesh(
      new THREE.BoxGeometry(w * (yy > h + 1 ? 0.72 : 1.02), 0.5, w * (yy > h + 1 ? 0.72 : 1.02)),
      ringMat,
    );
    ring.position.set(x, yy, z);
    group.add(ring);
  }
  const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 1.4, 46, 6), crownMat);
  spire.position.set(x, h + 18 + 23, z);
  group.add(spire);

  // Data streams to neighbouring towers.
  const streamMat = new THREE.ShaderMaterial({
    name: 'stream',
    vertexShader: vert,
    fragmentShader: streamFrag,
    uniforms: { ...shared, uColor: { value: new THREE.Color(0.2, 1.4, 1.8) }, uPhase: phase },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const ends = [
    // Streams run west and south, away from the skills camera, so none cut across the frame.
    new THREE.Vector3(-150, 120, -520),
    new THREE.Vector3(-160, 140, -720),
    new THREE.Vector3(-120, 190, -800),
    new THREE.Vector3(-200, 90, -640),
  ];
  ends.forEach((e, i) => {
    const s = new THREE.Vector3(x - w / 2, 70 + i * 34, z + (i - 1.5) * 8);
    const mid = s.clone().lerp(e, 0.5);
    mid.y += 25 + i * 6;
    const curve = new THREE.CatmullRomCurve3([s, mid, e]);
    const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 80, 0.45, 6, false), streamMat);
    tube.renderOrder = 4;
    group.add(tube);
  });

  return {
    object: group,
    anchor: new THREE.Vector3(x + w / 2, 80, z),
    setHover(v) {
      hover.value = v;
    },
    update({ dt }) {
      // hover speeds the signals up 1x → 4x, eased
      const target = 1 + hover.value * 3;
      speed.value += (target - speed.value) * Math.min(1, dt * 3);
      phase.value += dt * speed.value;
    },
    dispose: () => tex.dispose(),
  };
}
