import {
  BufferAttribute,
  type BufferGeometry,
  CanvasTexture,
  Group,
  Mesh,
  MeshBasicNodeMaterial,
  NormalBlending,
  PlaneGeometry,
  Vector3,
} from 'three/webgpu';
import { type N, T } from '../../engine/tsl';
import type { SceneContent as Content } from '../../sections';
import type { Mats } from '../block';
import { AMBER, HUES, READ, RIBBON } from './billboard-plan';
import { Kit, type P3 } from '../kit';
import { geometries } from '../kit-geometry';
import { frameMetal, neonLines } from './billboard-frame';
import { roll } from './billboard-words';
import { tube as pipe } from '../../life/loft';
import { lineWidth, neonLine } from '../../life/signs';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { airAt, U } from '../../engine/air';
import { panelWords, inkNode, glassPane } from './billboard-glass';

const { uniform, Fn, positionWorld, max, vec4, mix } = T;

/** Experience: a ribbon of lit glass bent round the tower, one pane to a role, with the city showing through it. */
export class Billboard {
  readonly group = new Group();
  /** The words and the little pictures, drawn at every pixel of the screen (engine/post.ts). The glass they hang in stays in the city. */
  readonly front = new Group();
  private panes: { mesh: Mesh; words: CanvasTexture; i: number; n: number }[] = [];
  /** 1 where the sharp words are shown, 0 where the glass carries its own. */
  private near = uniform(0).setGroup(T.renderGroup!);
  warm = false;
  private middle = new Vector3();
  private bin: { dispose(): void }[] = [];
  /** 1 for people who asked for less motion: no glitches and no sweeps. */
  readonly calm = uniform(0);
  constructor(c: Content, m: Mats) {
    const roles = c.experience.slice(0, 3);
    const step1 = RIBBON.panel + RIBBON.gap;
    const at = (i: number): number => (i - (roles.length - 1) / 2) * step1;
    const k = new Kit();
    const glow: BufferGeometry[] = [];
    frameMetal(k, roles.length, at);
    for (const [b, g] of geometries(k)) {
      const q = new Mesh(g, m[b]);
      q.castShadow = q.receiveShadow = b !== 'lamp';
      this.group.add(q);
      this.bin.push(g);
    }
    // the frames, a double line under the heading, and the heading itself, all bent glass tube
    const y0 = RIBBON.y - RIBBON.h / 2;
    const y1 = y0 + RIBBON.h;
    const hue = (g: BufferGeometry, h: P3): void => {
      const n = g.attributes.position!.count;
      const a = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) a.set(h, i * 3);
      g.setAttribute('aHue', new BufferAttribute(a, 3));
      g.deleteAttribute('uv');
      glow.push(roll(g.index ? g.toNonIndexed() : g));
    };
    roles.forEach((_, i) => {
      const x = at(i);
      const w = RIBBON.panel / 2;
      const cut = 2.2;
      const path: P3[] = [
        [x - w + cut, y0, 0.25],
        [x + w, y0, 0.25],
        [x + w, y1 - cut, 0.25],
        [x + w - cut, y1, 0.25],
        [x - w, y1, 0.25],
        [x - w, y0 + cut, 0.25],
      ];
      for (let j = 0; j < path.length; j++) {
        const a = path[j]!;
        const b = path[(j + 1) % path.length]!;
        const n = Math.max(1, Math.round(Math.abs(a[0] - b[0]) / 1.4));
        hue(
          pipe(
            Array.from(
              { length: n + 1 },
              (_, q) => a.map((v, z) => v + ((b[z]! - v) * q) / n) as unknown as P3,
            ),
            0.15,
            n * 2,
            false,
            7,
          ),
          HUES[i]!,
        );
      }
    });
    const text = 'EXPERIENCE';
    const s = RIBBON.heading;
    const tubes: BufferGeometry[] = [];
    neonLine(new Kit(), tubes, text, -lineWidth(text, s) / 2, y1 + 3.6, s, true, 0.026);
    for (const t of tubes) hue(t, AMBER);
    for (const e of [-1, 1]) {
      for (const [y, a, b] of [
        [y1 + 5.4, 21, 40],
        [y1 + 6.6, 21, 33],
        [y1 + 7.8, 21, 27],
      ] as const) {
        hue(
          pipe(
            Array.from({ length: 14 }, (_, q) => [e * (a + ((b - a) * q) / 13), y, 0] as P3),
            0.1,
            26,
            false,
            6,
          ),
          AMBER,
        );
      }
    }
    const lines = mergeGeometries(glow)!;
    const neon = neonLines();
    glow.forEach((g) => g.dispose());
    this.group.add(new Mesh(lines, neon));
    this.bin.push(lines, neon);
    const words = panelWords(this.bin, roles, c.org);
    roles.forEach((_, i) => {
      const g = new PlaneGeometry(RIBBON.panel, RIBBON.h, 28, 1);
      g.translate(at(i), RIBBON.y, 0);
      roll(g);
      const mat = glassPane(this.calm, this.near, words, i, roles.length);
      const q = new Mesh(g, mat);
      q.renderOrder = 21;
      q.name = 'experience';
      this.group.add(q);
      const ink = new Mesh(g);
      ink.frustumCulled = false;
      /* or its shader would be built in mid-flight, when it first comes into view */ this.front.add(
        ink,
      );
      this.panes.push({ mesh: ink, words, i, n: roles.length });
      this.bin.push(g, mat);
    });
  }

  /** Gives the sharp words their material. `hidden` is 1 where something in the city stands in front of the pixel being drawn. */
  dress(hidden: N): void {
    for (const { mesh, words, i, n } of this.panes) {
      const m = new MeshBasicNodeMaterial({
        transparent: true,
        depthWrite: false,
        blending: NormalBlending,
      });
      m.fog = false;
      m.premultipliedAlpha = true;
      const out = Fn(() => {
        const ink = inkNode(this.calm, words, i, n, U.time.add(i * 3.7).toVar(), true);
        const day = U.lamps.clamp(0, 1).oneMinus();
        const seen = hidden.oneMinus().mul(this.near);
        const air = airAt(positionWorld).toVar();
        const a = max(ink.a.mul(seen), 0.0008).toVar();
        return vec4(
          ink.light
            .mul(mix(1.42, 1.5, day))
            .mul(air.a)
            .add(air.rgb.mul(ink.a))
            .mul(seen)
            .div(a),
          a,
        );
      })().toVar();
      m.colorNode = out.rgb;
      m.opacityNode = out.a;
      mesh.material = m;
      this.bin.push(m);
    }
  }
  /** Whether the sharp words are worth drawing from here; the glass takes them over where they are not. */
  visible(eye: Vector3, ahead: Vector3): boolean {
    this.group.updateWorldMatrix(true, false);
    this.middle.set(0, RIBBON.y, RIBBON.r).applyMatrix4(this.group.matrixWorld).sub(eye);
    const d = this.middle.length();
    const k = Math.min(1, Math.max(0, (READ[1] - d) / (READ[1] - READ[0])));
    const on = k > 0 && this.middle.dot(ahead) > -40;
    this.near.value = on ? k : 0;
    this.front.position.copy(this.group.position);
    this.front.rotation.copy(this.group.rotation);
    this.front.visible = on || this.warm;
    return this.front.visible;
  }
  dispose(): void {
    this.bin.forEach((b) => b.dispose());
    this.group.removeFromParent();
  }
}
