/**
 * Holographic billboards (Brief §4): one per featured project, from `ctx.data.billboards`
 * (title + one detail line, passed in as plain data). Each is a CanvasTexture on a plane with a
 * hologram shader: tint, moving scanlines, a faint flicker and a glitch-in reveal on hover
 * (slice offsets + RGB split for ~0.5 s, never more than 3 bursts a second). Iron pylons hold
 * them above the mid-right street. Clicking goes to the project page.
 */
import {
  AdditiveBlending,
  BoxGeometry,
  Color,
  DoubleSide,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  PlaneGeometry,
  Quaternion,
  ShaderMaterial,
  Vector3,
} from 'three';
import { markBloom } from '../postfx';
import type { SceneBillboard, SceneTheme } from '../types';
import { createSurface, drawWithFonts, fitFont, FONT_DISPLAY, FONT_MONO } from './canvas';
import { NOISE, OUTPUT } from './glsl';
import { ANCHORS, STREET_Y } from './layout';
import type { WorldContext, WorldPart } from './types';

/** Offsets from the billboard anchor (staggered so all read from the `projects` waypoint). */
const SLOTS: ReadonlyArray<[number, number, number]> = [
  [-8.3, 5, -3.5],
  [11.4, 9, -3.9],
  [-2.7, 19, -14.1],
  [17, 24, -14.5],
];
const SIZE = [13, 6.5] as const;
const TEX = [512, 256] as const;

function drawBillboard(g: CanvasRenderingContext2D, b: SceneBillboard, index: number) {
  const [w, h] = TEX;
  g.clearRect(0, 0, w, h);
  g.fillStyle = 'rgba(255,255,255,0.035)';
  g.fillRect(0, 0, w, h);
  // HUD corner brackets.
  g.strokeStyle = '#fff';
  g.lineWidth = 4;
  const c = 28;
  for (const [x, y, dx, dy] of [
    [6, 6, 1, 1],
    [w - 6, 6, -1, 1],
    [6, h - 6, 1, -1],
    [w - 6, h - 6, -1, -1],
  ] as const) {
    g.beginPath();
    g.moveTo(x + dx * c, y);
    g.lineTo(x, y);
    g.lineTo(x, y + dy * c);
    g.stroke();
  }
  g.fillStyle = '#fff';
  g.textBaseline = 'alphabetic';
  g.font = `500 18px ${FONT_MONO}`;
  g.fillText(`PROJECT ${String(index + 1).padStart(2, '0')}`, 34, 48);
  const title = b.title.toUpperCase();
  const size = fitFont(g, title, FONT_DISPLAY, 700, w - 68, 46);
  g.font = `700 ${size}px ${FONT_DISPLAY}`;
  g.shadowColor = '#fff';
  g.shadowBlur = 10;
  g.fillText(title, 34, 118);
  g.shadowBlur = 0;
  g.fillRect(34, 138, 120, 3);
  const dsize = fitFont(g, b.detail, FONT_MONO, 500, w - 68, 24);
  g.font = `500 ${dsize}px ${FONT_MONO}`;
  g.fillText(b.detail, 34, 182);
  g.font = `500 16px ${FONT_MONO}`;
  g.fillText('▸ OPEN', w - 110, h - 30);
}

export interface Billboards extends WorldPart {
  group: Group;
}

export function createBillboards(ctx: WorldContext): Billboards {
  const group = new Group();
  group.name = 'billboards';
  const items = ctx.data.billboards.slice(0, SLOTS.length);
  const tint = { value: new Color() };
  const time = { value: 0 };
  const animate = { value: ctx.reducedMotion ? 0 : 1 };
  const plane = new PlaneGeometry(SIZE[0], SIZE[1]);
  const anchor = new Vector3(...ANCHORS.billboards);
  const viewer = new Vector3(0, 6, 6);
  const glitches: Array<{ value: number }> = [];
  let target: number[] = [];

  items.forEach((b, i) => {
    const surface = createSurface(TEX[0], TEX[1]);
    drawWithFonts(surface, (g) => drawBillboard(g, b, i));
    const glitch = { value: 0 };
    glitches.push(glitch);
    const material = new ShaderMaterial({
      name: 'billboard',
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      side: DoubleSide,
      fog: false,
      uniforms: {
        uMap: { value: surface.texture },
        uTint: tint,
        uTime: time,
        uAnimate: animate,
        uGlitch: glitch,
        uSeed: { value: i * 7.3 },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D uMap;
        uniform vec3 uTint;
        uniform float uTime, uAnimate, uGlitch, uSeed;
        varying vec2 vUv;
        ${NOISE}
        void main() {
          vec2 uv = vUv;
          float slice = floor(uv.y * 18.0);
          float burst = uGlitch * step(0.55, hash11(slice + floor(uTime * 14.0) + uSeed));
          uv.x += (hash11(slice * 3.1 + floor(uTime * 20.0)) - 0.5) * 0.12 * burst;
          float split = 0.006 + 0.02 * uGlitch;
          // Canvas pixels are straight alpha: weight colour by coverage before adding.
          vec4 r = texture2D(uMap, uv + vec2(split, 0.0));
          vec4 g = texture2D(uMap, uv);
          vec4 b = texture2D(uMap, uv - vec2(split, 0.0));
          vec3 tex = vec3(r.r * r.a, g.g * g.a, b.b * b.a);
          float scan = 0.78 + 0.22 * sin((uv.y * 260.0 - uTime * 6.0 * uAnimate));
          float sweep = smoothstep(0.0, 0.04, fract(uv.y * 0.5 - uTime * 0.12 * uAnimate)) * 0.25 + 0.85;
          float flick = 0.92 + 0.08 * vnoise(vec2(uTime * 7.0 * uAnimate, uSeed));
          vec3 col = tex * uTint * scan * sweep * flick * (1.1 + uGlitch * 0.8);
          gl_FragColor = vec4(col, 1.0);
          ${OUTPUT}
        }
      `,
    });
    const mesh = new Mesh(plane, material);
    const p = anchor.clone().add(new Vector3(...SLOTS[i]!));
    mesh.position.copy(p);
    mesh.rotation.y = Math.atan2(viewer.x - p.x, viewer.z - p.z);
    mesh.name = `billboard-${b.slug}`;
    markBloom(mesh);
    group.add(mesh);
    ctx.interaction.register(mesh, {
      id: `billboard-${b.slug}`,
      label: `${b.title}: ${b.detail}`,
      route: b.route,
      onHover: (on) => {
        target[i] = on ? 1 : 0;
        if (on && !ctx.reducedMotion) glitch.value = 1; // glitch-in, then it settles
      },
    });
  });
  target = items.map(() => 0);

  // Pylons: one instanced iron column per billboard, street to frame.
  const pylons = new InstancedMesh(
    new BoxGeometry(1, 1, 1).translate(0, 0.5, 0),
    new MeshStandardMaterial({ color: ctx.theme.palette.iron, roughness: 0.6, metalness: 0.7 }),
    items.length,
  );
  const m = new Matrix4();
  group.children.forEach((child, i) => {
    const bottom = child.position.y - SIZE[1] / 2;
    m.compose(
      new Vector3(child.position.x, STREET_Y, child.position.z),
      new Quaternion(),
      new Vector3(0.9, bottom - STREET_Y, 0.9),
    );
    pylons.setMatrixAt(i, m);
  });
  pylons.instanceMatrix.needsUpdate = true;
  pylons.computeBoundingSphere();
  group.add(pylons);
  ctx.root.add(group);

  const applyTheme = (t: SceneTheme) => {
    tint.value.set(t.palette.primary);
    (pylons.material as MeshStandardMaterial).color.set(t.palette.iron);
  };
  applyTheme(ctx.theme);
  return {
    group,
    applyTheme,
    update(dt, t) {
      time.value = t;
      // Hover glitch decays to a faint shimmer while hovered, 0 otherwise (~0.5 s burst).
      glitches.forEach((g, i) => {
        const rest = target[i]! * 0.08;
        g.value += (rest - g.value) * Math.min(1, dt * 4);
      });
    },
  };
}
