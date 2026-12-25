import type { P3 } from '../kit';
import {
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Group,
  Mesh,
  MeshBasicNodeMaterial,
  NoColorSpace,
  NormalBlending,
  PlaneGeometry,
  Vector3,
} from 'three/webgpu';
import { type N, T } from '../../engine/tsl';
import { layout, type Tip, tips } from './skill-plan';
import type { SkillGroup } from '../../sections';
import { airAt, U } from '../../engine/air';
import { FOOT, REACH, write } from './skill-signs';

const {
  uniform,
  uniformArray,
  vec4,
  varying,
  attribute,
  step,
  abs,
  smoothstep,
  vec3,
  Fn,
  vec2,
  length,
  max,
  min,
  fwidth,
  mix,
  positionWorld,
  texture,
  sin,
  exp,
  normalWorld,
} = T;

/** One hue to a category: amber, cyan, green, violet, rose. */
export const HUES: readonly P3[] = [
  [1, 0.5, 0.1],
  [0.05, 0.78, 1],
  [0.16, 0.92, 0.36],
  [0.56, 0.34, 1],
  [1, 0.16, 0.36],
];

/**
 * The skills themselves: a neon sign on the tip of every branch, dark board, bronze frame, thick glass letters in the colour of the category.
 * They hang in a scene of their own, which is drawn at every pixel of the screen after the city has been scaled up (engine/post.ts), so the words are as sharp as the page's.
 * Choosing a category folds the other signs away.
 */
export class Skills {
  /** Drawn on its own, over the city. */
  readonly front = new Group();
  /** The same signs in the ordinary picture, for whoever is too far away to read them. */
  readonly afar: Mesh;
  /** The category shown, or -1 for all. */
  chosen = -1;
  /** What the pointer may hit, named by category number. */
  readonly handles: Mesh[] = [];
  /** How far each category's signs are unfolded, 0 to 1. */
  readonly level: number[];
  private open: N;
  private pick = uniform(-1).setGroup(T.renderGroup!);
  private bin: { dispose(): void }[] = [];
  private list: Tip[];
  private mesh: Mesh<BufferGeometry>;
  private sheet: CanvasTexture;
  /** `at` is the foot of the trunk, `face` the way towards the visitor. */
  constructor(
    private groups: readonly SkillGroup[],
    at: P3,
    face: number,
  ) {
    this.list = tips(groups);
    this.level = groups.map(() => 1);
    this.open = uniformArray(this.level, 'float').setGroup(T.renderGroup);
    const faces = this.list.map((t) => layout(t.text));
    const { canvas, cells } = write(faces);
    const P: number[] = [];
    const Nn: number[] = [];
    const Q: number[] = [];
    const A: number[] = [];
    const S: number[] = [];
    const C: number[] = [];
    const I: number[] = [];
    const pick = new PlaneGeometry(1, 1);
    const s = Math.sin(face);
    const c = Math.cos(face);
    this.bin.push(pick);
    // each sign: its face with a margin for the glow, a back, and four thin sides
    this.list.forEach((t, k) => {
      const f = faces[k]!;
      const e = cells[k]!;
      const o = new Vector3(at[0] + c * t.x + s * t.z, t.y + FOOT, at[2] - s * t.x + c * t.z);
      const M = 1.1;
      const D = 0.7;
      const quad = (
        p: readonly (readonly [number, number, number])[],
        n: P3,
        kind: number,
      ): void => {
        const i = P.length / 3;
        for (const [x, y, z] of p) {
          P.push(o.x + c * x + s * z, o.y + y, o.z - s * x + c * z);
          Nn.push(c * n[0] + s * n[2], n[1], -s * n[0] + c * n[2]);
          Q.push(x, y - f.h / 2);
          A.push(
            e.x / canvas.width,
            1 - (e.y + e.h) / canvas.height,
            e.w / canvas.width,
            e.h / canvas.height,
          );
          S.push(f.w, f.h, f.size, kind);
          C.push(o.y, t.group, t.order, k);
        }
        I.push(i, i + 1, i + 2, i, i + 2, i + 3);
      };
      const w = f.w / 2;
      const h = f.h;
      quad(
        [
          [-w - M, -M, 0],
          [w + M, -M, 0],
          [w + M, h + M, 0],
          [-w - M, h + M, 0],
        ],
        [0, 0, 1],
        0,
      );
      quad(
        [
          [w, 0, -D],
          [-w, 0, -D],
          [-w, h, -D],
          [w, h, -D],
        ],
        [0, 0, -1],
        1,
      );
      quad(
        [
          [w, 0, 0],
          [w, 0, -D],
          [w, h, -D],
          [w, h, 0],
        ],
        [1, 0, 0],
        1,
      );
      quad(
        [
          [-w, 0, -D],
          [-w, 0, 0],
          [-w, h, 0],
          [-w, h, -D],
        ],
        [-1, 0, 0],
        1,
      );
      quad(
        [
          [-w, h, 0],
          [w, h, 0],
          [w, h, -D],
          [-w, h, -D],
        ],
        [0, 1, 0],
        1,
      );
      quad(
        [
          [-w, 0, -D],
          [w, 0, -D],
          [w, 0, 0],
          [-w, 0, 0],
        ],
        [0, -1, 0],
        1,
      );
      const p = new Mesh(pick);
      p.name = String(t.group);
      p.position.set(o.x, o.y + h / 2, o.z);
      p.rotation.y = face;
      p.scale.set(f.w, h, 1);
      p.updateMatrixWorld(true);
      this.handles.push(p);
    });
    const g = new BufferGeometry();
    for (const [n, a, z] of [
      ['position', P, 3],
      ['normal', Nn, 3],
      ['aAt', Q, 2],
      ['aCell', A, 4],
      ['aSize', S, 4],
      ['aWho', C, 4],
    ] as const) {
      g.setAttribute(n, new BufferAttribute(new Float32Array(a), z));
    }
    g.setIndex(I);
    this.sheet = new CanvasTexture(canvas);
    this.sheet.colorSpace = NoColorSpace;
    this.sheet.anisotropy = 4;
    this.mesh = new Mesh(g);
    this.mesh.frustumCulled = false;
    this.front.add(this.mesh);
    this.afar = new Mesh(g);
    this.afar.frustumCulled = false;
    this.afar.renderOrder = 22;
    this.afar.visible = false;
    g.computeBoundingSphere();
    this.bin.push(g, this.sheet);
  }

  /** Gives the signs their material. `hidden` is 1 where something in the city stands in front of the pixel being drawn. */
  dress(hidden: N): void {
    this.mesh.material = this.paint(hidden);
    const far = this.paint(null);
    far.mrtNode = T.mrt!({ normal: vec4(0), velocity: vec4(T.velocity.xy, 0, 1), albedo: vec4(0) });
    this.afar.material = far;
  }
  private paint(hidden: N | null): MeshBasicNodeMaterial {
    const m = new MeshBasicNodeMaterial({ transparent: true, blending: NormalBlending });
    m.fog = false;
    m.premultipliedAlpha = true;
    const at = varying(attribute('aAt', 'vec2'));
    const cell = varying(attribute('aCell', 'vec4'));
    const size = varying(attribute('aSize', 'vec4'));
    const who = attribute('aWho', 'vec4');
    const group = T.int(who.y.add(0.5));
    const lv = this.open.element(group);
    const hue = varying(
      uniformArray(
        HUES.map((h) => new Vector3(...h)),
        'vec3',
      ).element(group),
    );
    const own = varying(step(abs(this.pick.sub(who.y)), 0.5));
    // a sign folds down onto its branch, one after another; as it stands up again its tubes stutter and catch
    const show = varying(smoothstep(who.z.mul(0.045), who.z.mul(0.045).add(0.5), lv));
    const up = attribute('position', 'vec3');
    m.positionNode = vec3(up.x, who.x.add(up.y.sub(who.x).mul(show)), up.z);
    const out = Fn(() => {
      const w = size.x;
      const h = size.y;
      const b = abs(at).sub(vec2(w, h).mul(0.5));
      const edge = length(max(b, 0))
        .add(min(max(b.x, b.y), 0))
        .toVar();
      const px = max(fwidth(at.x), 0.004).toVar();
      const aa = (d: N): N => smoothstep(px.mul(0.7), px.mul(-0.7), d);
      const sky = mix(U.horizon, U.zenith, 0.4).mul(U.cool).add(U.sun.mul(0.35));
      const air = airAt(positionWorld).toVar();
      const inside = aa(edge).toVar();
      const q = at.add(vec2(w, h).mul(0.5)).div(vec2(w, h)).clamp(0.001, 0.999);
      const d = texture(this.sheet, cell.xy.add(q.mul(cell.zw)))
        .r.oneMinus()
        .mul(REACH)
        .toVar();
      const r = max(size.z.mul(0.072), px.mul(0.62)).toVar();
      const glass = aa(d.sub(r)).toVar();
      const core = d.div(r).clamp(0, 1).pow(2).oneMinus().max(0).sqrt();
      const beat = T.fract!(
        sin(T.floor!(U.time.mul(17)).add(who.w.mul(7.7)).mul(12.9898)).mul(43758.5),
      );
      const on = mix(step(beat, show.mul(1.3).sub(0.2)), 1, smoothstep(0.9, 0.999, show))
        .mul(own.mul(0.22).add(1))
        .toVar();
      const day = U.lamps.clamp(0, 1).oneMinus();
      // dark enamel, a bronze frame, and a thin line of the same light just inside it
      const board = vec3(0.007, 0.009, 0.012).add(hue.mul(0.012)).add(sky.mul(0.012));
      const bronze = vec3(0.62, 0.38, 0.17).mul(
        sky
          .mul(0.34)
          .add(vec3(0.1, 0.07, 0.045))
          .add(hue.mul(0.1)),
      );
      const rail = aa(edge.add(0.42).negate());
      const piping = aa(abs(edge.add(0.78)).sub(max(px.mul(0.55), 0.055)));
      const lit = hue
        .mul(1.25)
        .add(vec3(1).mul(core.pow(2).mul(0.3)))
        .mul(core.mul(0.7).add(0.6))
        .mul(mix(1.35, 1.6, day));
      const near = hue.mul(exp(d.mul(-5)).mul(mix(0.24, 0.1, day))).mul(inside);
      const body = mix(mix(board, bronze, rail), hue.mul(0.95), piping).add(near.mul(on));
      const face = mix(body, mix(vec3(0.12), lit, on), glass);
      const halo = hue
        .mul(exp(max(edge, 0).mul(-2.6)).mul(mix(0.12, 0.05, day)))
        .mul(inside.oneMinus())
        .mul(smoothstep(1.05, 0.6, edge))
        .mul(on);
      const side = vec3(0.3, 0.19, 0.09).mul(sky).mul(normalWorld.y.mul(0.3).add(0.62));
      const flat = step(0.5, size.w);
      const a = mix(inside, 1, flat).toVar();
      const light = mix(face.mul(inside).add(halo), side, flat);
      const seen = (hidden ? hidden.oneMinus() : T.float!(1)).mul(step(0.02, show));
      const solid = max(a.mul(seen), 0.0008);
      return vec4(light.mul(air.a).add(air.rgb.mul(a)).mul(seen).div(solid), solid);
    })().toVar();
    m.colorNode = out.rgb;
    m.opacityNode = out.a;
    this.bin.push(m);
    return m;
  }

  /** Whether the sharp layer is worth drawing from here. Beyond 560 m a letter is a few pixels tall, and the signs join the ordinary picture. `warm` shows both, so that both are built during loading. */
  warm = false;
  visible(eye: Vector3, ahead: Vector3): boolean {
    const b = this.mesh.geometry.boundingSphere!;
    const d = this.v.copy(b.center).sub(eye);
    const far = d.length();
    const near = far < 560;
    this.afar.visible = !near || this.warm;
    return this.warm || (near && (far < b.radius * 1.2 || d.dot(ahead) > -b.radius));
  }
  private v = new Vector3();
  show(i: number): void {
    this.chosen = i >= 0 && i < this.groups.length ? i : -1;
  }
  update(dt: number): void {
    this.pick.value = this.chosen;
    const k = dt > 0 ? 1 - Math.exp(-dt * 4.2) : 1;
    this.level.forEach((v, i) => {
      const to = this.chosen < 0 || i === this.chosen ? 1 : 0;
      this.level[i] = Math.abs(to - v) < 0.004 ? to : v + (to - v) * k;
    });
  }
  dispose(): void {
    this.bin.forEach((b) => b.dispose());
  }
}
