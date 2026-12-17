import * as THREE from 'three';
import { GLSL_COMMON, GLSL_OUTPUT, shared, NEON_LIST } from '../shared';
import { mulberry32, pick, range } from '../util';
import type { Placer } from './kit';
import type { Facade, Part, RoofSign } from '../types';

// Every street sign in the city comes from one canvas atlas and one instanced draw call.
// Text is original (generic words, katakana/kanji for flavour) — no real brands.

const HORIZONTAL = [
  'NOODLES',
  'OPEN 24H',
  'ARCADE',
  'HOTEL',
  'SYNTH',
  'BAR 夜',
  'DATA',
  'VOLT',
  'ラーメン',
  'ネオン',
  'カラオケ',
  '電脳',
  'CLINIC',
  'NEXUS',
  'RAIN',
  '未来',
];
const VERTICAL = [
  'ラーメン',
  '夜市',
  '電脳街',
  'ホテル',
  '薬局',
  '酒場',
  'サイバー',
  '雨の街',
  '未来都市',
  'カラオケ',
  '龍',
  '電気',
  '喫茶',
  'ネオン',
  '24時',
  '回路',
];

const CELL_W = 512;
const CELL_H = 256;
const V_W = 128;
const V_H = 1024;
const FONT = '"Chakra Petch", "Yu Gothic UI", "Yu Gothic", "Hiragino Sans", "Meiryo", sans-serif';

function drawAtlas(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 2048;
  c.height = 2048;
  const g = c.getContext('2d')!;
  g.fillStyle = '#000';
  g.fillRect(0, 0, c.width, c.height);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  // Two passes per glyph: a wide soft halo (alpha) and a crisp tube (white). The shader colours them.
  const glow = (draw: () => void) => {
    g.shadowColor = 'rgba(255,255,255,0.9)';
    g.shadowBlur = 22;
    g.fillStyle = 'rgba(255,255,255,0.5)';
    g.strokeStyle = 'rgba(255,255,255,0.5)';
    draw();
    g.shadowBlur = 0;
    g.fillStyle = '#fff';
    g.strokeStyle = '#fff';
    draw();
  };
  HORIZONTAL.forEach((txt, i) => {
    const x = (i % 4) * CELL_W;
    const y = Math.floor(i / 4) * CELL_H;
    g.save();
    g.beginPath();
    g.rect(x, y, CELL_W, CELL_H);
    g.clip();
    g.lineWidth = 6;
    glow(() => {
      g.strokeRect(x + 18, y + 18, CELL_W - 36, CELL_H - 36);
    });
    const size = txt.length > 6 ? 96 : 120;
    g.font = `600 ${size}px ${FONT}`;
    glow(() => g.fillText(txt, x + CELL_W / 2, y + CELL_H / 2 + 6, CELL_W - 70));
    g.restore();
  });
  VERTICAL.forEach((txt, i) => {
    const x = i * V_W;
    const y = 1024;
    g.save();
    g.beginPath();
    g.rect(x, y, V_W, V_H);
    g.clip();
    g.lineWidth = 5;
    glow(() => g.strokeRect(x + 12, y + 14, V_W - 24, V_H - 28));
    const chars = [...txt];
    const step = Math.min(150, (V_H - 80) / chars.length);
    g.font = `700 ${Math.min(96, step * 0.82)}px ${FONT}`;
    chars.forEach((ch, k) => {
      glow(() => g.fillText(ch, x + V_W / 2, y + 40 + step * (k + 0.5), V_W - 26));
    });
    g.restore();
  });
  return c;
}

const vert = /* glsl */ `
attribute vec4 aRect;
attribute vec3 aColor;
attribute vec2 aAnim; // x = phase, y = flicker style
varying vec2 vUv;
varying vec3 vColor;
varying vec2 vAnim;
varying vec3 vW;
void main(){
  vUv = aRect.xy + uv * aRect.zw;
  vColor = aColor;
  vAnim = aAnim;
  vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0);
  vW = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;
const frag = /* glsl */ `
${GLSL_COMMON}
uniform sampler2D uAtlas;
varying vec2 vUv;
varying vec3 vColor;
varying vec2 vAnim;
varying vec3 vW;
void main(){
  float a = texture2D(uAtlas, vUv).r;
  float tube = smoothstep(0.75, 1.0, a);
  float halo = smoothstep(0.02, 0.6, a);
  // flicker: most signs steady with a slow breath; a few stutter like failing tubes
  float t = uTime + vAnim.x * 10.0;
  float on = 0.85 + 0.15 * sin(t * 1.7);
  if (vAnim.y > 0.85) on *= step(0.25, fract(sin(floor(t * 9.0)) * 43758.5));
  vec3 panel = vec3(0.006, 0.005, 0.01);
  vec3 col = panel + vColor * (tube * 4.2 + halo * 0.9) * on * uNeon;
  col += vec3(0.055, 0.052, 0.06) * uDay; // the dark backing board, in daylight
  col = applyFog(col, vW);
  gl_FragColor = vec4(col, 1.0);
  ${GLSL_OUTPUT}
}
`;

export interface SignsPart extends Part {
  texture: THREE.CanvasTexture;
}

export function createSigns(
  facades: Facade[],
  roofSigns: RoofSign[],
  seed: number,
  placer: Placer | null = null,
): SignsPart {
  const rng = mulberry32(seed ^ 0x5e1);
  const rng2 = mulberry32(seed ^ 0x77b);
  /** On the models, finds the wall behind a sign; nudges it up and along until it lies flat, or gives up. */
  const onWall = (f: Facade, y: number, z: number, w: number, h: number): THREE.Vector3 | null => {
    if (!placer) return new THREE.Vector3(f.x, y, z);
    const n = new THREE.Vector3(f.nx, 0, 0);
    for (let k = 0; k < 14; k++) {
      const at = new THREE.Vector3(
        f.x,
        y + (k ? (rng2() - 0.3) * 8 : 0),
        k ? Math.min(f.z1 - w / 2, Math.max(f.z0 + w / 2, z + (rng2() - 0.5) * 8)) : z,
      );
      if (at.y - h / 2 < 3) continue;
      const p = placer.mount(at, n, w, h, 1, 7);
      if (p) return p;
    }
    return null;
  };
  const tex = new THREE.CanvasTexture(drawAtlas());
  tex.colorSpace = THREE.NoColorSpace;
  tex.anisotropy = 4;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;

  interface Sign {
    m: THREE.Matrix4;
    rect: [number, number, number, number];
    color: THREE.Color;
    anim: [number, number];
  }
  const signs: Sign[] = [];
  const o = new THREE.Object3D();
  const add = (pos: THREE.Vector3, rotY: number, w: number, h: number, vertical: boolean) => {
    o.position.copy(pos);
    o.rotation.set(0, rotY, 0);
    o.scale.set(w, h, 1);
    o.updateMatrix();
    const i = Math.floor(rng() * 16);
    const rect: [number, number, number, number] = vertical
      ? [(i * V_W) / 2048, 0, V_W / 2048, V_H / 2048]
      : [
          ((i % 4) * CELL_W) / 2048,
          1 - (Math.floor(i / 4) + 1) * (CELL_H / 2048),
          CELL_W / 2048,
          CELL_H / 2048,
        ];
    signs.push({
      m: o.matrix.clone(),
      rect,
      color: pick(rng, NEON_LIST).clone(),
      anim: [rng(), rng()],
    });
  };

  for (const f of facades) {
    const len = f.z1 - f.z0;
    // Blade signs stick out from the facade so they read from down the avenue.
    const blades = Math.floor(len / 9);
    for (let i = 0; i < blades; i++) {
      if (rng() < 0.35) continue;
      const z = f.z0 + (i + 0.5) * (len / blades);
      const h = range(rng, 7, 15);
      const y = range(rng, 7, Math.max(8, Math.min(f.h - h - 2, 34))) + h / 2;
      if (y + h / 2 > f.h) continue;
      // rotation 0: the plane's normal is ±Z, so it faces up and down the avenue
      const p = onWall(f, y, z, 0.4, h);
      if (p) add(p.setX(p.x + f.nx * (placer ? 1.05 : 1.4)), 0, 1.8, h, true);
    }
    // Flat signs above the shop fronts, facing the avenue.
    const flats = Math.floor(len / 12);
    for (let i = 0; i < flats; i++) {
      if (rng() < 0.4) continue;
      const z = f.z0 + (i + 0.5) * (len / flats);
      const w = range(rng, 5, 9);
      const y = rng() < 0.6 ? 6.2 : range(rng, 10, Math.max(11, f.h - 4));
      if (y + 1.5 > f.h) continue;
      const p = onWall(f, y, z, w, w / 2);
      if (p) add(p.setX(p.x + f.nx * 0.25), f.nx > 0 ? Math.PI / 2 : -Math.PI / 2, w, w / 2, false);
    }
  }

  // Rooftop billboards: the big horizontal signs, plus a dark steel frame behind each.
  const frames: THREE.Matrix4[] = [];
  for (const r of roofSigns) {
    const h = r.w / 2;
    add(new THREE.Vector3(r.x, r.y, r.z), r.rotY, r.w, h, false);
    o.position.set(r.x, r.y - h / 2 - 1.2, r.z);
    o.rotation.set(0, r.rotY, 0);
    o.scale.set(r.w * 0.9, h + 1.8, 0.4);
    o.updateMatrix();
    o.translateZ(-0.35);
    o.updateMatrix();
    frames.push(o.matrix.clone());
  }

  const geo = new THREE.PlaneGeometry(1, 1);
  const n = signs.length;
  const rect = new Float32Array(n * 4);
  const col = new Float32Array(n * 3);
  const anim = new Float32Array(n * 2);
  const mat = new THREE.ShaderMaterial({
    name: 'signs',
    vertexShader: vert,
    fragmentShader: frag,
    uniforms: { ...shared, uAtlas: { value: tex } },
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.InstancedMesh(geo, mat, Math.max(n, 1));
  signs.forEach((s, i) => {
    mesh.setMatrixAt(i, s.m);
    rect.set(s.rect, i * 4);
    col.set([s.color.r, s.color.g, s.color.b], i * 3);
    anim.set(s.anim, i * 2);
  });
  mesh.count = n;
  geo.setAttribute('aRect', new THREE.InstancedBufferAttribute(rect, 4));
  geo.setAttribute('aColor', new THREE.InstancedBufferAttribute(col, 3));
  geo.setAttribute('aAnim', new THREE.InstancedBufferAttribute(anim, 2));
  mesh.frustumCulled = false;
  mesh.name = 'signs';
  const group = new THREE.Group();
  group.add(mesh);
  if (frames.length) {
    const frameGeo = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
    const fm = new THREE.InstancedMesh(
      frameGeo,
      new THREE.MeshStandardMaterial({ color: '#16171d', metalness: 0.7, roughness: 0.5 }),
      frames.length,
    );
    frames.forEach((m, i) => fm.setMatrixAt(i, m));
    fm.computeBoundingSphere();
    group.add(fm);
  }
  return { object: group, texture: tex, dispose: () => tex.dispose() };
}
