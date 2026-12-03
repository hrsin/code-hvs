/**
 * Trophy hologram on the workstation desk (Brief §4 → achievements): a lathed cup rendered as
 * a scan-lined, fresnel-edged hologram over a small emitter puck, with a caption card. It turns
 * slowly; hover speeds the turn and brightens it. The caption is the registry label.
 */
import {
  AdditiveBlending,
  CylinderGeometry,
  DoubleSide,
  Group,
  LatheGeometry,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  ShaderMaterial,
  SphereGeometry,
  Color,
  Vector2,
} from 'three';
import { markBloom } from '../postfx';
import type { SceneTheme } from '../types';
import { createSurface, drawWithFonts, fitFont, FONT_MONO } from '../world/canvas';
import { OUTPUT } from '../world/glsl';
import type { WorldContext, WorldPart } from '../world/types';
import { sceneObject } from './registry';

/** Cup profile (radius, height) in metres, bottom to rim. */
const PROFILE: ReadonlyArray<[number, number]> = [
  [0, 0],
  [0.07, 0],
  [0.07, 0.015],
  [0.025, 0.03],
  [0.018, 0.09],
  [0.03, 0.11],
  [0.075, 0.15],
  [0.085, 0.22],
  [0.08, 0.24],
];

export function createTrophy(ctx: WorldContext, parent: Group): WorldPart {
  const info = sceneObject('trophy', ctx.data, ctx.flags);
  const root = new Group();
  root.name = 'trophy';
  root.position.set(1.12, 0.78, 0.12); // right end of the desk top (workstation local frame)

  const uniforms = { uColor: { value: new Color() }, uTime: { value: 0 }, uBoost: { value: 0 } };
  const holo = new ShaderMaterial({
    name: 'trophy-holo',
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    blending: AdditiveBlending,
    uniforms,
    vertexShader: /* glsl */ `
      varying vec3 vN;
      varying vec3 vView;
      varying float vY;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vN = normalize(normalMatrix * normal);
        vView = normalize(-mv.xyz);
        vY = position.y;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uTime, uBoost;
      varying vec3 vN;
      varying vec3 vView;
      varying float vY;
      void main() {
        float fres = pow(1.0 - abs(dot(normalize(vN), vView)), 2.0);
        float scan = 0.65 + 0.35 * step(0.5, fract(vY * 160.0 - uTime * 2.0));
        float a = (0.18 + fres * 0.9) * scan * (1.0 + uBoost * 0.8);
        gl_FragColor = vec4(uColor * a, 1.0);
        ${OUTPUT}
      }
    `,
  });
  const cup = new Mesh(
    new LatheGeometry(
      PROFILE.map(([r, y]) => new Vector2(r, y)),
      28,
    ),
    holo,
  );
  cup.position.y = 0.06;
  const spin = new Group();
  spin.add(cup);

  const puckMat = new MeshStandardMaterial({ roughness: 0.4, metalness: 0.6 });
  const lensMat = new MeshBasicMaterial({ toneMapped: false });
  const puck = new Mesh(new CylinderGeometry(0.09, 0.1, 0.025, 24), puckMat);
  puck.position.y = 0.0125;
  const lens = new Mesh(new CylinderGeometry(0.06, 0.06, 0.004, 24), lensMat);
  lens.position.y = 0.027;

  // Caption card floating behind the cup.
  const card = createSurface(256, 64);
  const cardMat = new MeshBasicMaterial({
    map: card.texture,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
  });
  const caption = new Mesh(new PlaneGeometry(0.36, 0.09), cardMat);
  caption.position.set(0, 0.4, -0.02);
  const [title, detail] = info.label.split(' · ');
  let captionColor = '#fff';
  const drawCaption = () =>
    drawWithFonts(card, (g) => {
      g.clearRect(0, 0, 256, 64);
      g.fillStyle = captionColor;
      g.textAlign = 'center';
      const head = (title ?? info.label).toUpperCase();
      g.font = `700 ${fitFont(g, head, FONT_MONO, 700, 236, 22)}px ${FONT_MONO}`;
      g.fillText(head, 128, 26);
      g.font = `500 16px ${FONT_MONO}`;
      g.fillText(detail ?? '', 128, 52);
    });

  const hit = new Mesh(new SphereGeometry(0.22, 8, 6), new MeshBasicMaterial({ visible: false }));
  hit.position.y = 0.2;
  root.add(spin, puck, lens, caption, hit);
  markBloom(spin);
  markBloom(lens);
  markBloom(caption);
  parent.add(root);

  let hovered = false;
  ctx.interaction.register(root, { ...info, onHover: (on) => (hovered = on) });

  const applyTheme = (t: SceneTheme) => {
    uniforms.uColor.value.set(t.palette.amber).multiplyScalar(1.6);
    puckMat.color.set(t.palette.iron);
    lensMat.color.set(t.palette.amber).multiplyScalar(1.8);
    captionColor = t.palette.amber;
    drawCaption();
  };
  applyTheme(ctx.theme);

  return {
    applyTheme,
    update(dt, t) {
      const b = uniforms.uBoost.value;
      uniforms.uBoost.value = b + ((hovered ? 1 : 0) - b) * Math.min(1, dt * 6);
      if (ctx.reducedMotion) return;
      uniforms.uTime.value = t;
      spin.rotation.y += dt * (0.5 + uniforms.uBoost.value * 2);
    },
    dispose() {
      card.texture.dispose();
    },
  };
}
