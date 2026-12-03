/**
 * CAN-frame packet streams (Brief §4 → lap-analysis toolchain): glowing packets riding splines
 * between the PCB tower, the battery tower and the billboard block. Hover slows the traffic and
 * fades in hex frame IDs beside every other packet. Draw calls: one merged line mesh, one
 * instanced packet mesh, one instanced label mesh; an invisible fat tube is the hit target.
 */
import {
  AdditiveBlending,
  BoxGeometry,
  CatmullRomCurve3,
  Color,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  Quaternion,
  ShaderMaterial,
  TubeGeometry,
  Vector3,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { markBloom } from '../postfx';
import type { TierConfig } from '../quality';
import type { SceneTheme } from '../types';
import { createSurface, drawWithFonts, FONT_MONO } from '../world/canvas';
import { OUTPUT } from '../world/glsl';
import type { WorldContext, WorldPart } from '../world/types';
import { CAN_IDS } from './monitorUi';
import { sceneObject } from './registry';

type P = [number, number, number];
/** Routes: PCB tower ↔ battery tower in front of the deck, and out to the billboard block. */
const ROUTES: readonly P[][] = [
  [
    [20, 8, -31],
    [6, 3, -24],
    [-8, 5, -28],
    [-19, 9, -36],
  ],
  [
    [20, -6, -41],
    [2, -12, -50],
    [-19, -5, -45],
  ],
  [
    [22, 13, -30],
    [36, 18, -52],
    [30, 22, -66],
  ],
  [
    [-20, 2, -35],
    [-38, 6, -62],
    [-30, 14, -110],
  ],
];
const PER_ROUTE = 12;
const SPEED = 0.07; // curve fraction per second
const LABEL_CELLS = 8; // atlas: 2 columns × 4 rows of 128 × 32

export function createCanStream(ctx: WorldContext): WorldPart {
  const curves = ROUTES.map((pts) => new CatmullRomCurve3(pts.map((p) => new Vector3(...p))));
  const lineMat = new MeshBasicMaterial({
    transparent: true,
    opacity: 0.35,
    blending: AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const lines = new Mesh(
    mergeGeometries(curves.map((c) => new TubeGeometry(c, 64, 0.05, 4, false))),
    lineMat,
  );
  const hit = new Mesh(
    mergeGeometries(curves.map((c) => new TubeGeometry(c, 24, 1.6, 5, false))),
    new MeshBasicMaterial({ visible: false }),
  );
  lines.name = 'can-stream';
  hit.add(lines);
  markBloom(lines);

  const count = curves.length * PER_ROUTE;
  const packetMat = new MeshBasicMaterial({ toneMapped: false });
  const packets = new InstancedMesh(new BoxGeometry(0.9, 0.32, 0.32), packetMat, count);
  packets.frustumCulled = false;
  markBloom(packets);
  const u = Float32Array.from({ length: count }, (_, i) => (i % PER_ROUTE) / PER_ROUTE);
  const tint = [new Color(), new Color()];

  // Hex ID labels: camera-facing instanced quads sampling a small canvas atlas.
  const atlas = createSurface(256, 128);
  drawWithFonts(atlas, (g) => {
    g.clearRect(0, 0, 256, 128);
    g.font = `600 20px ${FONT_MONO}`;
    g.textBaseline = 'middle';
    g.fillStyle = '#fff'; // tinted in the shader
    for (let i = 0; i < LABEL_CELLS; i++) {
      const id = CAN_IDS[i % CAN_IDS.length]!;
      g.fillText(
        `0x${id.toString(16).toUpperCase().padStart(3, '0')}`,
        (i % 2) * 128 + 10,
        Math.floor(i / 2) * 32 + 16,
      );
    }
  });
  const labelCount = count / 2;
  const centers = new InstancedBufferAttribute(new Float32Array(labelCount * 3), 3);
  const cells = new InstancedBufferAttribute(
    Float32Array.from({ length: labelCount }, (_, i) => (i * 3) % LABEL_CELLS),
    1,
  );
  const labelUniforms = {
    uMap: { value: atlas.texture },
    uColor: { value: new Color() },
    uOpacity: { value: 0 },
  };
  const labelGeo = new PlaneGeometry(2.4, 0.6);
  labelGeo.setAttribute('aCenter', centers);
  labelGeo.setAttribute('aCell', cells);
  const labels = new InstancedMesh(
    labelGeo,
    new ShaderMaterial({
      name: 'can-labels',
      transparent: true,
      depthWrite: false,
      uniforms: labelUniforms,
      vertexShader: /* glsl */ `
        attribute vec3 aCenter;
        attribute float aCell;
        varying vec2 vUv;
        void main() {
          vec2 cell = vec2(mod(aCell, 2.0), floor(aCell / 2.0));
          vUv = (cell + vec2(uv.x, 1.0 - uv.y)) / vec2(2.0, 4.0);
          vUv.y = 1.0 - vUv.y;
          vec4 mv = viewMatrix * vec4(aCenter, 1.0);
          mv.xy += position.xy + vec2(1.4, 0.7);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D uMap;
        uniform vec3 uColor;
        uniform float uOpacity;
        varying vec2 vUv;
        void main() {
          float a = texture2D(uMap, vUv).a * uOpacity;
          if (a < 0.01) discard;
          gl_FragColor = vec4(uColor * a, a);
          ${OUTPUT}
        }
      `,
    }),
    labelCount,
  );
  labels.frustumCulled = false;
  labels.visible = false;
  markBloom(labels);
  ctx.root.add(hit, packets, labels);

  let hovered = false;
  let hover = 0;
  let speedScale = 1;
  const info = sceneObject('can-stream', ctx.data, ctx.flags);
  ctx.interaction.register(hit, { ...info, onHover: (on) => (hovered = on) });

  const m = new Matrix4();
  const q = new Quaternion();
  const pos = new Vector3();
  const tan = new Vector3();
  const one = new Vector3(1, 1, 1);
  const X = new Vector3(1, 0, 0);
  const place = () => {
    for (let i = 0; i < count; i++) {
      const curve = curves[Math.floor(i / PER_ROUTE)]!;
      curve.getPointAt(u[i]!, pos);
      curve.getTangentAt(u[i]!, tan);
      packets.setMatrixAt(i, m.compose(pos, q.setFromUnitVectors(X, tan), one));
      if (i % 2 === 0) centers.setXYZ(i / 2, pos.x, pos.y, pos.z);
    }
    packets.instanceMatrix.needsUpdate = true;
    centers.needsUpdate = true;
  };
  place();

  const applyTheme = (t: SceneTheme) => {
    lineMat.color.set(t.palette.primary);
    tint[0]!.set(t.palette.primary).multiplyScalar(2.2);
    tint[1]!.set(t.palette.accent).multiplyScalar(2.2);
    for (let i = 0; i < count; i++) packets.setColorAt(i, tint[i % 3 === 0 ? 1 : 0]!);
    packets.instanceColor!.needsUpdate = true;
    labelUniforms.uColor.value.set(t.palette.ivory);
  };
  applyTheme(ctx.theme);
  const setTier = (tier: TierConfig) => {
    speedScale = tier.staticSkyline ? 0.7 : 1;
  };
  setTier(ctx.tier);

  return {
    applyTheme,
    setTier,
    update(dt) {
      hover += ((hovered ? 1 : 0) - hover) * Math.min(1, dt * 6);
      labelUniforms.uOpacity.value = hover;
      labels.visible = hover > 0.01;
      if (ctx.reducedMotion) return;
      const step = dt * SPEED * speedScale * (1 - 0.8 * hover);
      for (let i = 0; i < count; i++) u[i] = (u[i]! + step) % 1;
      place();
    },
    dispose() {
      atlas.texture.dispose();
    },
  };
}
