import {
  type CanvasTexture,
  Group,
  Mesh,
  MeshBasicNodeMaterial,
  NormalBlending,
  PlaneGeometry,
  Vector3,
} from 'three/webgpu';
import { ROLES } from '../../camera/holds';
import { type N, T } from '../../engine/tsl';
import type { SceneContent as Content } from '../../sections';
import type { Mats } from '../block';
import { PANE, READ, THREAD } from './billboard-plan';
import { Kit } from '../kit';
import { geometries } from '../kit-geometry';
import { neonLines, threadMetal } from './billboard-frame';
import { across, stillNeon, threadNeon } from './billboard-neon';
import { scaleOf } from './billboard-time';
import { roll } from './billboard-words';
import { airAt, U } from '../../engine/air';
import { panelWords, inkNode, glassPane } from './billboard-glass';

const { uniform, Fn, positionWorld, max, vec4, mix } = T;

interface Pane {
  ink: Mesh;
  words: CanvasTexture;
  lit: { value: number } & N;
}

/** How bright a pane's words are that stands to the side. */
const ASIDE = 0.4;

/**
 * Experience: one pane of lit glass to a role, on a screw thread round the tower. The page turns the thread (`turn`), so
 * that one role stands in front while the newer ones have gone up and round to the left and the older ones wait below.
 */
export class Billboard {
  readonly group = new Group();
  /** The words and the little pictures, drawn at every pixel of the screen (engine/post.ts). The glass they hang in stays in the city. */
  readonly front = new Group();
  /** What turns, in the city and in that sharper layer. */
  private thread = new Group();
  private inks = new Group();
  private panes: Pane[] = [];
  /** 1 where the sharp words are shown, 0 where the glass carries its own. */
  private near = uniform(0).setGroup(T.renderGroup!);
  warm = false;
  private middle = new Vector3();
  private bin: { dispose(): void }[] = [];
  /** 1 for people who asked for less motion: no glitches and no sweeps. */
  readonly calm = uniform(0);
  constructor(c: Content, m: Mats) {
    const roles = c.experience.slice(0, ROLES);
    const n = roles.length;
    const scale = scaleOf(roles.map((r) => r.period));
    // the thread goes a little beyond the first and the last month
    const from = Math.min(-0.62, scale ? scale.at(scale.stretches[0]!.to) - 0.1 : 0);
    const to = Math.max(n - 0.38, scale ? scale.at(scale.stretches[n - 1]!.from) + 0.1 : 0);
    const k = new Kit();
    threadMetal(k, n, from, to);
    for (const [b, g] of geometries(k)) {
      const q = new Mesh(g, m[b]);
      q.castShadow = q.receiveShadow = true;
      this.thread.add(q);
      this.bin.push(g);
    }
    const neon = neonLines();
    const still = stillNeon();
    const moving = threadNeon(n, scale, from, to);
    this.group.add(new Mesh(still, neon), this.thread);
    this.thread.add(new Mesh(moving, neon));
    this.front.add(this.inks);
    this.bin.push(still, moving, neon);
    const words = panelWords(this.bin, roles, c.org);
    roles.forEach((_, i) => {
      const g = new PlaneGeometry(PANE.w, PANE.h, 32, 1);
      g.translate(across(i), PANE.y - THREAD.fall * i, 0);
      roll(g);
      const lit = uniform(1) as Pane['lit'];
      const mat = glassPane(this.calm, this.near, lit, words, i, n);
      const q = new Mesh(g, mat);
      q.renderOrder = 21;
      q.name = 'experience';
      this.thread.add(q);
      const ink = new Mesh(g);
      // or its shader would be built in mid-flight, when it first comes into view
      ink.frustumCulled = false;
      this.inks.add(ink);
      this.panes.push({ ink, words, lit });
      this.bin.push(g, mat);
    });
    this.turn(0);
  }

  /** Turns the thread until role `at` stands in front; 0.5 is half way from the newest to the next. */
  turn(at: number): void {
    for (const g of [this.thread, this.inks]) {
      g.rotation.y = -at * THREAD.turn;
      g.position.y = at * THREAD.fall;
    }
    this.panes.forEach((p, i) => {
      const off = Math.min(1, Math.abs(i - at) * 1.25);
      p.lit.value = 1 - (1 - ASIDE) * off * off * (3 - 2 * off);
    });
  }

  /** Gives the sharp words their material. `hidden` is 1 where something in the city stands in front of the pixel being drawn. */
  dress(hidden: N): void {
    this.panes.forEach(({ ink: mesh, words, lit }, i) => {
      const m = new MeshBasicNodeMaterial({
        transparent: true,
        depthWrite: false,
        blending: NormalBlending,
      });
      m.fog = false;
      m.premultipliedAlpha = true;
      const out = Fn(() => {
        const t = U.time.add(i * 3.7).toVar();
        const ink = inkNode(this.calm, words, i, this.panes.length, t, true);
        const day = U.lamps.clamp(0, 1).oneMinus();
        const seen = hidden.oneMinus().mul(this.near);
        const air = airAt(positionWorld).toVar();
        const a = max(ink.a.mul(seen), 0.0008).toVar();
        return vec4(
          ink.light
            .mul(mix(1.42, 1.5, day))
            .mul(lit)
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
    });
  }
  /** Whether the sharp words are worth drawing from here; the glass takes them over where they are not. */
  visible(eye: Vector3, ahead: Vector3): boolean {
    this.group.updateWorldMatrix(true, false);
    this.middle.set(0, PANE.y, PANE.r).applyMatrix4(this.group.matrixWorld).sub(eye);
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
