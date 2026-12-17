import * as THREE from 'three';
import { GLSL_COMMON, GLSL_OUTPUT, shared } from '../shared';
import { mulberry32, range } from '../util';
import { MONO_FONT } from './hologram';
import type { Placer } from './kit';
import type { Facade, NorthFace, Part } from '../types';

// Big advertising screens on the avenue towers, after the dense street views of neon cities:
// LED video walls whose dot-matrix shows up close, and a couple of white backlit lightboxes.
// Kept to about ten across the whole avenue, above the shop signs, so they accent the skyline
// instead of filling it. All artwork is drawn here: invented names, no real brands.

const CELL = 512;
const COLS = 4;
const ROWS = 2;

type Poster = (g: CanvasRenderingContext2D) => void;

const POSTERS: { light: boolean; draw: Poster }[] = [
  {
    light: false,
    draw(g) {
      // night market: magenta → violet, two big vertical characters
      const gr = g.createLinearGradient(0, 0, 0, CELL);
      gr.addColorStop(0, '#2a0430');
      gr.addColorStop(1, '#6a0a5a');
      g.fillStyle = gr;
      g.fillRect(0, 0, CELL, CELL);
      g.fillStyle = '#ff4fd8';
      g.font = `700 200px "Noto Sans JP", "Yu Gothic", sans-serif`;
      g.textAlign = 'center';
      g.fillText('夜', CELL / 2, 210);
      g.fillText('市', CELL / 2, 420);
      g.fillStyle = '#ffd0f4';
      g.font = `600 30px ${MONO_FONT}`;
      g.fillText('NIGHT MARKET · 24H', CELL / 2, 485);
    },
  },
  {
    light: false,
    draw(g) {
      // a bank: deep blue, gold ring
      g.fillStyle = '#04102a';
      g.fillRect(0, 0, CELL, CELL);
      g.strokeStyle = '#ffc861';
      g.lineWidth = 22;
      g.beginPath();
      g.arc(CELL / 2, 210, 120, 0, Math.PI * 2);
      g.stroke();
      g.lineWidth = 6;
      g.beginPath();
      g.arc(CELL / 2, 210, 80, 0.4, Math.PI * 1.6);
      g.stroke();
      g.fillStyle = '#ffe3a8';
      g.font = `700 74px ${MONO_FONT}`;
      g.textAlign = 'center';
      g.fillText('KAIROS', CELL / 2, 420);
      g.font = `500 26px ${MONO_FONT}`;
      g.fillStyle = '#8fb3ff';
      g.fillText('TIME IS CREDIT', CELL / 2, 465);
    },
  },
  {
    light: false,
    draw(g) {
      // an abstract face in profile, pink on black, like a cosmetics ad
      g.fillStyle = '#07020a';
      g.fillRect(0, 0, CELL, CELL);
      const gr = g.createRadialGradient(300, 230, 20, 260, 260, 260);
      gr.addColorStop(0, '#ffb3ef');
      gr.addColorStop(0.5, '#ff2bd6');
      gr.addColorStop(1, 'rgba(60,0,60,0)');
      g.fillStyle = gr;
      g.beginPath();
      g.moveTo(330, 40);
      g.bezierCurveTo(200, 60, 150, 170, 170, 230);
      g.lineTo(130, 300);
      g.lineTo(175, 310);
      g.bezierCurveTo(165, 360, 190, 380, 230, 372);
      g.lineTo(240, 430);
      g.bezierCurveTo(300, 470, 380, 480, 460, 470);
      g.lineTo(470, 40);
      g.closePath();
      g.fill();
      g.strokeStyle = 'rgba(255,255,255,0.55)';
      g.lineWidth = 3;
      for (let i = 0; i < 14; i++) {
        g.beginPath();
        g.moveTo(330 + i * 9, 60);
        g.bezierCurveTo(250 + i * 12, 200, 380 + i * 6, 330, 300 + i * 12, 480);
        g.stroke();
      }
      g.fillStyle = '#ffffff';
      g.font = `600 30px ${MONO_FONT}`;
      g.fillText('LUMEN / SKIN 2.0', 26, 490);
    },
  },
  {
    light: true,
    draw(g) {
      // ramen lightbox: white, red characters
      g.fillStyle = '#f3efe8';
      g.fillRect(0, 0, CELL, CELL);
      g.fillStyle = '#d4141c';
      g.font = `900 150px "Noto Sans JP", "Yu Gothic", sans-serif`;
      g.textAlign = 'center';
      g.fillText('ラー', CELL / 2, 200);
      g.fillText('メン', CELL / 2, 360);
      g.fillStyle = '#111';
      g.font = `700 40px ${MONO_FONT}`;
      g.fillText('OPEN ALL NIGHT', CELL / 2, 450);
    },
  },
  {
    light: false,
    draw(g) {
      // synth-life: chrome text over a perspective grid
      const gr = g.createLinearGradient(0, 0, 0, CELL);
      gr.addColorStop(0, '#10001f');
      gr.addColorStop(1, '#3a0a5e');
      g.fillStyle = gr;
      g.fillRect(0, 0, CELL, CELL);
      g.strokeStyle = 'rgba(25,240,255,0.6)';
      g.lineWidth = 2;
      for (let i = 0; i < 12; i++) {
        const y = 300 + i * i * 2.2;
        g.beginPath();
        g.moveTo(0, y);
        g.lineTo(CELL, y);
        g.stroke();
      }
      for (let i = -8; i <= 8; i++) {
        g.beginPath();
        g.moveTo(CELL / 2 + i * 10, 300);
        g.lineTo(CELL / 2 + i * 70, CELL);
        g.stroke();
      }
      const t = g.createLinearGradient(0, 130, 0, 250);
      t.addColorStop(0, '#ffffff');
      t.addColorStop(0.5, '#9fe9ff');
      t.addColorStop(1, '#ff7be6');
      g.fillStyle = t;
      g.font = `800 92px ${MONO_FONT}`;
      g.textAlign = 'center';
      g.fillText('SYNTH', CELL / 2, 190);
      g.fillText('LIFE', CELL / 2, 275);
    },
  },
  {
    light: false,
    draw(g) {
      // live channel: amber bars and a ticker
      g.fillStyle = '#0a0602';
      g.fillRect(0, 0, CELL, CELL);
      for (let i = 0; i < 16; i++) {
        const h = 60 + Math.abs(Math.sin(i * 1.7) * 260);
        g.fillStyle = i % 5 === 0 ? '#ff2bd6' : '#ff9a3c';
        g.fillRect(28 + i * 29, 420 - h, 20, h);
      }
      g.fillStyle = '#ffd9a8';
      g.font = `700 44px ${MONO_FONT}`;
      g.fillText('CH 07 · LIVE', 28, 480);
      g.font = `700 64px ${MONO_FONT}`;
      g.fillText('RIOT RADIO', 28, 80);
    },
  },
  {
    light: false,
    draw(g) {
      // an airline: cyan arrow over a dark gradient
      const gr = g.createLinearGradient(0, 0, CELL, CELL);
      gr.addColorStop(0, '#001a24');
      gr.addColorStop(1, '#00384a');
      g.fillStyle = gr;
      g.fillRect(0, 0, CELL, CELL);
      g.fillStyle = '#19f0ff';
      g.beginPath();
      g.moveTo(90, 330);
      g.lineTo(420, 140);
      g.lineTo(360, 260);
      g.lineTo(440, 300);
      g.closePath();
      g.fill();
      g.fillStyle = '#e6fbff';
      g.font = `800 70px ${MONO_FONT}`;
      g.fillText('ORBIT AIR', 40, 440);
      g.font = `500 26px ${MONO_FONT}`;
      g.fillText('MOON SHUTTLE · DAILY', 42, 480);
    },
  },
  {
    light: true,
    draw(g) {
      // electronics lightbox: white, black characters, red stamp
      g.fillStyle = '#f5f3ef';
      g.fillRect(0, 0, CELL, CELL);
      g.fillStyle = '#111111';
      g.font = `900 190px "Noto Sans JP", "Yu Gothic", sans-serif`;
      g.textAlign = 'center';
      g.fillText('電脳', CELL / 2, 270);
      g.fillStyle = '#d4141c';
      g.fillRect(CELL / 2 - 150, 330, 300, 90);
      g.fillStyle = '#ffffff';
      g.font = `700 52px ${MONO_FONT}`;
      g.fillText('PARTS · 3F', CELL / 2, 392);
    },
  },
];

function drawAtlas(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = CELL * COLS;
  c.height = CELL * ROWS;
  const g = c.getContext('2d')!;
  POSTERS.forEach((p, i) => {
    g.save();
    g.translate((i % COLS) * CELL, Math.floor(i / COLS) * CELL);
    g.beginPath();
    g.rect(0, 0, CELL, CELL);
    g.clip();
    p.draw(g);
    g.restore();
  });
  return c;
}

const vert = /* glsl */ `
attribute vec4 aRect;   // atlas cell: x, y, w, h
attribute vec4 aParams; // x = lightbox (0/1), y = seed, z = aspect (w/h), w = gain
varying vec2 vUv; varying vec4 vRect; varying vec4 vParams; varying vec3 vW;
void main(){
  vUv = uv; vRect = aRect; vParams = aParams;
  vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0);
  vW = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;
const frag = /* glsl */ `
${GLSL_COMMON}
uniform sampler2D uAtlas;
varying vec2 vUv; varying vec4 vRect; varying vec4 vParams; varying vec3 vW;
void main(){
  float light = vParams.x;
  float seed = vParams.y;
  float aspect = vParams.z;
  // Cover-fit the square poster into the screen and pan slowly along the cropped axis.
  vec2 uv = vUv;
  float pan = 0.5 + 0.5 * sin(uTime * 0.07 + seed * 6.0);
  if (aspect < 1.0) uv.x = (uv.x - 0.5) * aspect + 0.5 + (pan - 0.5) * (1.0 - aspect);
  else uv.y = (uv.y - 0.5) / aspect + 0.5 + (pan - 0.5) * (1.0 - 1.0 / aspect);
  // LED screens: a rare horizontal glitch slice
  float gl = step(0.985, hash12(vec2(floor(uTime * 6.0), seed))) * (1.0 - light);
  uv.x += gl * (hash12(vec2(floor(uv.y * 18.0), floor(uTime * 6.0))) - 0.5) * 0.08;
  vec3 col = texture2D(uAtlas, vRect.xy + clamp(uv, 0.002, 0.998) * vRect.zw).rgb;
  col = col * col; // the atlas is sRGB-ish: rough linearise

  if (light < 0.5) {
    // LED wall: round diodes on a grid, which average out with distance
    vec2 g = vUv * vec2(aspect, 1.0) * 150.0;
    float d = length(fract(g) - 0.5);
    float dots = smoothstep(0.48, 0.2, d);
    float fw = fwidth(g.x);
    dots = mix(dots, 0.62, smoothstep(0.25, 0.9, fw));
    col *= dots * 1.35;
    // scan sweep and a gentle breathing
    float sweep = smoothstep(0.03, 0.0, abs(fract(vUv.y - uTime * 0.08 + seed) - 0.5));
    col += col * sweep * 0.8;
    col *= 0.85 + 0.15 * sin(uTime * 1.3 + seed * 9.0);
  } else {
    // lightbox: evenly backlit, brighter in the middle, a faint fluorescent flicker
    float lit = 0.85 + 0.15 * (1.0 - length(vUv - 0.5));
    col *= lit * (0.97 + 0.03 * step(0.5, hash12(vec2(floor(uTime * 20.0), seed))));
  }
  col *= vParams.w;
  col = applyFog(col, vW);
  gl_FragColor = vec4(col, 1.0);
  ${GLSL_OUTPUT}
}
`;

export function createScreens(
  facades: Facade[],
  northFaces: NorthFace[],
  seed: number,
  placer: Placer | null = null,
): Part {
  const rng = mulberry32(seed ^ 0x5c4ee);
  const rng2 = mulberry32(seed ^ 0x3d1);
  /** On the models, finds flat wall for a screen between two heights (and within `slide` along the face). */
  const fit = (
    p: { x: number; z: number; nx: number; nz: number; w: number; h: number; y: number },
    lo: number,
    hi: number,
    slide: number,
  ): boolean => {
    if (!placer) return true;
    const n = new THREE.Vector3(p.nx, 0, p.nz);
    for (let k = 0; k < 14; k++) {
      const s = k ? (rng2() - 0.5) * slide : 0;
      const at = new THREE.Vector3(
        p.x + (p.nz ? s : 0),
        k ? range(rng2, lo, Math.max(lo, hi)) : p.y,
        p.z + (p.nx ? s : 0),
      );
      const q = placer.mount(at, n, p.w, p.h, 1.2, 10);
      if (!q) continue;
      p.x = q.x;
      p.y = q.y;
      p.z = q.z;
      return true;
    }
    return false;
  };
  const group = new THREE.Group();
  group.name = 'screens';

  // Each pick: centre of the face it hangs on (x, z), outward normal (nx, nz), size and height.
  const picks: { x: number; z: number; nx: number; nz: number; w: number; h: number; y: number }[] =
    [];
  const size = () => {
    const portrait = rng() < 0.55;
    const h = portrait ? range(rng, 18, 28) : range(rng, 11, 16);
    return { h, w: portrait ? h * range(rng, 0.5, 0.62) : h * range(rng, 1.5, 1.8) };
  };

  // Most screens face up-town (+Z), toward the camera as it travels down the city: on the north
  // faces of tall front-row towers, one every ~150 m per side of the avenue.
  const lastN: Record<number, number> = { [-1]: Infinity, [1]: Infinity };
  for (const f of [...northFaces].sort((a, b) => b.z - a.z)) {
    if (picks.length >= 7) break;
    const side = Math.sign(f.x);
    if (f.h < 75 || f.w < 16 || lastN[side] - f.z < 150 || rng() < 0.25) continue;
    const { w, h } = size();
    if (w > f.w - 3) continue;
    const top = Math.min(105, f.h - 4);
    if (top - h < 45) continue;
    const p = {
      x: f.x + (range(rng, -1, 1) * (f.w - w - 3)) / 2,
      z: f.z,
      nx: 0,
      nz: 1,
      w,
      h,
      y: range(rng, 45 + h / 2, top - h / 2),
    };
    if (!fit(p, 45 + h / 2, top - h / 2, (f.w - w) * 0.6)) continue;
    picks.push(p);
    lastN[side] = f.z;
  }
  // A few more on the avenue facades themselves, seen from the street and the metro ride.
  const lastA: Record<number, number> = { [-1]: Infinity, [1]: Infinity };
  const nPrev = picks.length;
  for (const f of facades.filter((f) => f.h > 48 && f.z1 - f.z0 > 13).sort((a, b) => b.z0 - a.z0)) {
    if (picks.length - nPrev >= 4) break;
    if (lastA[f.nx] - f.z1 < 220 || rng() < 0.35) continue;
    const len = f.z1 - f.z0;
    const { w: w0, h } = size();
    const w = Math.min(w0, len - 2);
    const top = Math.min(100, f.h - 3);
    if (top - h < 30) continue;
    const p = {
      x: f.x,
      z: f.z0 + range(rng, w / 2 + 1, Math.max(w / 2 + 1, len - w / 2 - 1)),
      nx: f.nx,
      nz: 0,
      w,
      h,
      y: range(rng, 30 + h / 2, top - h / 2),
    };
    if (!fit(p, 30 + h / 2, top - h / 2, (len - w) * 0.6)) continue;
    picks.push(p);
    lastA[f.nx] = f.z0;
  }

  const tex = new THREE.CanvasTexture(drawAtlas());
  tex.anisotropy = 4;
  const geo = new THREE.PlaneGeometry(1, 1);
  const n = picks.length;
  const rects = new Float32Array(n * 4);
  const params = new Float32Array(n * 4);
  const mesh = new THREE.InstancedMesh(
    geo,
    new THREE.ShaderMaterial({
      name: 'adScreens',
      vertexShader: vert,
      fragmentShader: frag,
      uniforms: { ...shared, uAtlas: { value: tex } },
    }),
    n,
  );
  const bezel = new THREE.InstancedMesh(
    new THREE.BoxGeometry(1, 1, 1),
    new THREE.MeshStandardMaterial({ color: '#111216', metalness: 0.6, roughness: 0.5 }),
    n,
  );
  const o = new THREE.Object3D();
  picks.forEach((p, i) => {
    const rotY = p.nz > 0 ? 0 : p.nx > 0 ? Math.PI / 2 : -Math.PI / 2;
    const poster = (i + Math.floor(rng() * POSTERS.length)) % POSTERS.length;
    o.position.set(p.x + p.nx * 0.62, p.y, p.z + p.nz * 0.62);
    o.rotation.set(0, rotY, 0);
    o.scale.set(p.w, p.h, 1);
    o.updateMatrix();
    mesh.setMatrixAt(i, o.matrix);
    o.position.set(p.x + p.nx * 0.3, p.y, p.z + p.nz * 0.3);
    o.scale.set(p.w + 1.0, p.h + 1.0, 0.55);
    o.updateMatrix();
    bezel.setMatrixAt(i, o.matrix);
    rects.set(
      [(poster % COLS) / COLS, 1 - (Math.floor(poster / COLS) + 1) / ROWS, 1 / COLS, 1 / ROWS],
      i * 4,
    );
    const light = POSTERS[poster].light;
    params.set([light ? 1 : 0, rng(), p.w / p.h, light ? 0.5 : 0.62], i * 4);
  });
  geo.setAttribute('aRect', new THREE.InstancedBufferAttribute(rects, 4));
  geo.setAttribute('aParams', new THREE.InstancedBufferAttribute(params, 4));
  for (const m of [mesh, bezel]) {
    m.computeBoundingSphere();
    m.frustumCulled = false;
    group.add(m);
  }

  return { object: group, dispose: () => tex.dispose() };
}
