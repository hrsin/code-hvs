import {
  BufferAttribute,
  type BufferGeometry,
  CatmullRomCurve3,
  CurvePath,
  InstancedBufferAttribute,
  LineCurve3,
  Mesh,
  MeshBasicNodeMaterial,
  SphereGeometry,
  Group,
  TubeGeometry,
  Vector3,
  InstancedBufferGeometry,
  AdditiveBlending,
} from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { T, type N } from '../../engine/tsl';
import { airAt, airFade, lightOnly, U } from '../../engine/air';
import { HERALD } from '../../city/marks/skyline';
import { glyph } from '../letters';
import { lineWidth } from '../signs';
const {
  Fn,
  attribute,
  varying,
  vec3,
  vec4,
  float,
  sin,
  cos,
  abs,
  dot,
  exp,
  floor,
  fract,
  fwidth,
  max,
  mix,
  normalize,
  smoothstep,
  step,
  uniform,
  uniformArray,
  cameraPosition,
  positionGeometry,
  positionWorld,
  positionPrevious,
} = T;

/** Radius of the ring, its height, and how much of its circle a word may fill, in metres. It hangs below the figure's feet, inside the camera's circle. */
export const RING = { r: 204, y: 636, wide: 436, tall: 54 } as const;
/** The word bends less than the ring does. On the ring itself a long name turns so far away at both ends that its first and last letters close up. */
const CURVE = 285;
const GAP = 0.22;
const STROKE = 0.074;

/** One word bent round the ring, as thick tubes. aBit: which word, which letter, how many letters, metres along the stroke in letter heights. */
function word(text: string, w: number): BufferGeometry[] {
  const H = Math.min(RING.tall, RING.wide / lineWidth(text, 1));
  const out: BufferGeometry[] = [];
  const count = text.replace(/ /g, '').length;
  let u = -lineWidth(text, 1) / 2;
  let k = 0;
  for (const c of text) {
    const g = glyph(c);
    for (const st of g.strokes) {
      const p = st.map(([x, y]) => new Vector3((u + x * 0.96) * H, (y - 0.5) * H, 0));
      const straight = st.length < 7;
      const curve = straight
        ? p.slice(1).reduce((path, q, i) => {
            path.add(new LineCurve3(p[i]!, q));
            return path;
          }, new CurvePath<Vector3>())
        : new CatmullRomCurve3(p, false, 'centripetal');
      const long = curve.getLength() / H;
      const add = (t: BufferGeometry, along: (i: number) => number): void => {
        const n = t.attributes.position!.count;
        const a = new Float32Array(n * 4);
        for (let i = 0; i < n; i++) a.set([w, k, count, along(i)], i * 4);
        t.setAttribute('aBit', new BufferAttribute(a, 4));
        t.deleteAttribute('uv');
        out.push(t.toNonIndexed());
      };
      if (straight) {
        for (let i = 0; i < p.length - 1; i++) {
          const t = new TubeGeometry(
            new LineCurve3(p[i]!, p[i + 1]!),
            Math.max(1, Math.ceil(p[i]!.distanceTo(p[i + 1]!) / H / 0.3)),
            STROKE * H,
            9,
          );
          const q = t.attributes.uv!.clone();
          const l = p[i]!.distanceTo(p[i + 1]!) / H;
          add(t, (j) => q.getX(j) * l);
        }
      } else {
        const t = new TubeGeometry(curve as CatmullRomCurve3, st.length * 2, STROKE * H, 9);
        const q = t.attributes.uv!.clone();
        add(t, (j) => q.getX(j) * long);
      }
      for (const e of straight ? p : [p[0]!, p[p.length - 1]!]) {
        const b = new SphereGeometry(STROKE * H, 9, 6);
        b.translate(e.x, e.y, 0);
        add(b, () => 0);
      }
    }
    if (c !== ' ') k++;
    u += g.w + GAP;
  }
  return out;
}

/**
 * The words that circle the Herald. The ring turns so that the word is always read from where the visitor is, a little behind them, and never quite still.
 * Words change one letter at a time: the old goes out, the new comes on with the stutter of a cold tube.
 */
export class Lettering {
  readonly group = new Group();
  private turn = uniform(0).setGroup(T.renderGroup!);
  private before = uniform(0).setGroup(T.renderGroup!);
  private lit: number[];
  private bin: { dispose(): void }[] = [];
  private angle = 0;
  private now = -1;
  private placed = false;
  constructor(words: readonly string[]) {
    this.lit = words.map(() => 0);
    const parts = words.flatMap((t, i) => word(t, i));
    const g = mergeGeometries(parts)!;
    parts.forEach((p) => p.dispose());
    const lit = uniformArray(this.lit, 'float').setGroup(T.renderGroup);
    const bit = attribute('aBit', 'vec4');
    // the wave of light runs along the word; each letter hesitates before it holds
    const wave = lit
      .element(T.int(bit.x.add(0.5)))
      .mul(bit.z.add(2.2))
      .sub(bit.y);
    const on = varying(smoothstep(0, 1, wave));
    const shows = step(0.001, wave);
    const letter = varying(bit.y.add(bit.x.mul(17)));
    const along = varying(bit.w);
    const bend = (p: N, turn: N): N => {
      const a = p.x.div(CURVE).add(turn);
      const r = float(CURVE).add(p.z);
      const in_ = CURVE - RING.r;
      return vec3(
        sin(a).mul(r).sub(sin(turn).mul(in_)),
        p.y,
        cos(a).mul(r).sub(cos(turn).mul(in_)),
      );
    };
    const m = new MeshBasicNodeMaterial({ transparent: true });
    lightOnly(m);
    m.mrtNode = T.mrt!({ normal: vec4(0), velocity: vec4(T.velocity.xy, 0, 1), albedo: vec4(0) });
    m.positionNode = Fn(() => {
      const p = positionGeometry
        .add(
          attribute('normal', 'vec3').mul(
            float(STROKE * 34)
              .mul(U.lamps.clamp(0, 1).oneMinus())
              .mul(0.42),
          ),
        )
        .mul(shows)
        .toVar();
      positionPrevious.assign(bend(p, this.before));
      return bend(p, this.turn);
    })();
    const n = normalize(
      varying(
        bend(attribute('normal', 'vec3').mul(vec3(1, 1, 1)), this.turn).sub(
          vec3(sin(this.turn), 0, cos(this.turn)).mul(RING.r),
        ),
      ),
    );
    const v = normalize(cameraPosition.sub(positionWorld));
    const core = max(dot(n, v), 0);
    // up close the tubes are rows of bulbs; far off they melt into one bright line
    const beads = along.div(0.15);
    const wide = fwidth(beads);
    const bulb = mix(
      exp(fract(beads).sub(0.5).mul(4.2).pow(2).negate()).mul(1.5).add(0.25),
      0.95,
      smoothstep(0.18, 0.5, wide),
    );
    const stutter = step(
      fract(sin(floor(U.time.mul(16)).add(letter.mul(7.7)).mul(12.9898)).mul(43758.5)),
      on.mul(1.25),
    );
    const power = on.mul(stutter);
    const a = airAt(positionWorld).a.pow(0.4);
    // light against a dark sky; by day the same gold, deeper in colour and held by a dark bronze edge, or a bright sky would wash it out
    const night = U.lamps.clamp(0, 1);
    const gold = mix(vec3(0.95, 0.42, 0.09), vec3(1.25, 0.86, 0.44), core.pow(1.4))
      .mul(bulb)
      .mul(core.mul(0.85).add(0.35))
      .mul(1.95);
    const noon = mix(
      vec3(0.05, 0.016, 0.003),
      mix(vec3(0.95, 0.33, 0.012), vec3(1.7, 0.86, 0.12), core.pow(4)),
      smoothstep(0.52, 0.8, core),
    ).mul(bulb.mul(0.3).add(0.8));
    m.colorNode = mix(noon, gold, night).mul(mix(0.5, 1, a));
    m.opacityNode = power.mul(0.97).mul(smoothstep(0, 0.25, core).mul(0.5).add(0.5));
    const text = new Mesh(g, m);
    text.frustumCulled = false;
    text.renderOrder = 34;
    this.group.add(text);
    this.bin.push(g, m);
    this.rails();
    this.group.position.set(HERALD.at[0], RING.y, HERALD.at[2]);
  }
  /** Two hoops of small lamps, above and below the word, turning slowly against each other. */
  private rails(): void {
    const s = new SphereGeometry(1, 8, 6);
    const g = new InstancedBufferGeometry();
    const a: number[] = [];
    const N0 = 120;
    g.index = s.index;
    for (const [k, q] of Object.entries(s.attributes)) g.setAttribute(k, q);
    for (const e of [-1, 1]) {
      for (let i = 0; i < N0; i++) a.push((i / N0) * Math.PI * 2, e, i % 10 === 0 ? 2.6 : 1.15);
    }
    g.instanceCount = N0 * 2;
    g.setAttribute('aLamp', new InstancedBufferAttribute(new Float32Array(a), 3));
    const m = new MeshBasicNodeMaterial({
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
    });
    const l = attribute('aLamp', 'vec3');
    const at = l.x.add(U.time.mul(0.035).mul(l.y));
    lightOnly(m);
    m.positionNode = positionGeometry
      .mul(l.z)
      .add(vec3(sin(at).mul(RING.r + 2), l.y.mul(RING.tall / 2 + 11), cos(at).mul(RING.r + 2)));
    const big = varying(step(2, l.z));
    m.colorNode = mix(vec3(0.06, 0.75, 0.9), vec3(1.3, 0.8, 0.3), big)
      .mul(
        abs(sin(varying(l.x).mul(30).add(U.time.mul(1.4))))
          .mul(0.5)
          .add(0.6),
      )
      .mul(U.lamps.mul(0.8).add(0.35))
      .mul(airFade().pow(0.5));
    const q = new Mesh(g, m);
    q.frustumCulled = false;
    q.renderOrder = 34;
    this.group.add(q);
    this.bin.push(s, g, m);
  }
  /** `want` is the word to show, or -1 for none. `still` keeps the ring from swaying, for people who asked for less motion. */
  update(t: number, dt: number, eye: Vector3, want: number, still = false): void {
    const face =
      Math.atan2(eye.x - HERALD.at[0], eye.z - HERALD.at[2]) +
      (still ? 0 : Math.sin(t * 0.19) * 0.13);
    const d = Math.atan2(Math.sin(face - this.angle), Math.cos(face - this.angle));
    this.before.value = this.turn.value;
    const jump = !this.placed || dt === 0;
    this.angle += jump ? d : d * (1 - Math.exp(-dt * 1.6));
    this.turn.value = this.angle;
    if (jump) this.before.value = this.angle;
    this.placed = true;
    // frozen pictures show the finished word
    if (dt === 0) {
      this.lit.forEach((_, i) => {
        this.lit[i] = i === want ? 1 : 0;
      });
      this.now = want;
      return;
    }
    if (this.now !== want) {
      const old = this.now;
      if (old < 0 || this.lit[old]! <= 0) this.now = want;
      else this.lit[old] = Math.max(0, this.lit[old]! - dt / 0.7);
    } else if (want >= 0) this.lit[want] = Math.min(1, this.lit[want]! + dt / 1.3);
  }
  dispose(): void {
    this.bin.forEach((b) => b.dispose());
    this.group.removeFromParent();
  }
}
