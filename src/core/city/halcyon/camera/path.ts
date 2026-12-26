import { CatmullRomCurve3, Matrix4, Quaternion, Vector3 } from 'three/webgpu';
import { monotone, RATE, soften, swell } from './curves';
import { files } from '../engine/files';
import { type Finder, NAMED, type PathFile, type Key, type Look, type Pose } from './path-types';

const named: Finder = (n) => (NAMED[n] ? new Vector3(...NAMED[n]) : undefined);

/** Seconds over which position and direction are rounded off. Real cameras have weight: neither may change pace abruptly. */
const SOFT_MOVE = 0.42;

const SOFT_TURN = 0.62;

const UP = new Vector3(0, 1, 0);

/**
 * Position follows a centripetal curve re-timed by its true length, so speed never lurches at a key.
 * The camera keeps its eye on whatever the keys name and moves its attention from one to the next, as an operator would, instead of turning from angle to angle.
 * It leans into turns by itself; `roll` in a key only adds to that. Everything is worked out once, then read back by time.
 */
export class Path {
  readonly duration: number;
  readonly length: number;
  private n: number;
  private p: Float64Array[];
  private q: Float64Array[];
  private c: Float64Array[];
  private v: Float64Array;

  constructor(
    readonly file: PathFile,
    find: Finder = named,
  ) {
    const K = file.keys;
    if (K.length < 2) throw new Error(`Path "${file.name}" needs at least two keys`);
    for (let i = 1; i < K.length; i++) {
      if (K[i]!.t <= K[i - 1]!.t) {
        throw new Error(`Path "${file.name}": key ${i + 1} is not later than key ${i}`);
      }
    }
    const times = K.map((k) => k.t);
    this.duration = times[K.length - 1]!;
    const n = (this.n = Math.max(2, Math.round(this.duration * RATE) + 1));
    const tracks = (m: number) => Array.from({ length: m }, () => new Float64Array(n));
    const time = (i: number) => (i / (n - 1)) * this.duration;
    const segment = (t: number) => {
      let i = 0;
      while (i < K.length - 2 && t >= K[i + 1]!.t) i++;
      return i;
    };
    this.p = tracks(3);
    this.q = tracks(4);
    this.c = tracks(3);
    this.v = new Float64Array(n);

    // where: distance along the curve against time
    const P = K.map((k) => new Vector3(...k.pos));
    const curve = P.some((a) => a.distanceTo(P[0]!) > 1e-4)
      ? new CatmullRomCurve3(P, file.loop, 'centripetal')
      : null;
    const steps = 80;
    const table = [0];
    const at = [0];
    const a = new Vector3();
    const b = new Vector3();
    let L = 0;
    for (let i = 0; i < K.length - 1; i++) {
      for (let s = 1; s <= steps; s++) {
        if (curve) {
          curve.getPoint((i + (s - 1) / steps) / (K.length - 1), a);
          curve.getPoint((i + s / steps) / (K.length - 1), b);
          L += a.distanceTo(b);
        }
        table.push(L);
      }
      at.push(L);
    }
    this.length = L;
    const travel = monotone(times, at);
    const place = (s: number, out: Vector3) => {
      if (!curve) {
        out.copy(P[0]!);
        return;
      }
      let lo = 0;
      let hi = table.length - 1;
      while (hi - lo > 1) {
        const mid = (lo + hi) >> 1;
        if (table[mid]! <= s) lo = mid;
        else hi = mid;
      }
      curve.getPoint(
        Math.min(
          1,
          (lo + (s - table[lo]!) / Math.max(1e-6, table[hi]! - table[lo]!)) / (table.length - 1),
        ),
        out,
      );
    };
    for (let i = 0; i < n; i++) {
      let t = time(i);
      const k = segment(t);
      const A = K[k]!;
      const B = K[k + 1]!;
      const mode = A.ease ?? 'smooth';
      let s = travel(t);
      if ((mode === 'hold' || mode === 'cut') && t < B.t) {
        t = A.t;
        s = travel(t);
      } else if (mode === 'linear') {
        s = travel(A.t) + ((travel(B.t) - travel(A.t)) * (t - A.t)) / (B.t - A.t);
      }
      place(s, a);
      this.p[0]![i] = a.x;
      this.p[1]![i] = a.y;
      this.p[2]![i] = a.z;
    }
    if (!K.some((k) => k.ease === 'cut')) soften(this.p, SOFT_MOVE);
    const pos = (i: number, out: Vector3) => {
      i = Math.min(n - 1, Math.max(0, i));
      return out.set(this.p[0]![i]!, this.p[1]![i]!, this.p[2]![i]!);
    };

    // which way: attention passes from one key's subject to the next while each is being followed
    const G = K.filter((k): k is Key & { look: Look } => !!k.look);
    if (!G.length) throw new Error(`Path "${file.name}" never says where to look`);
    if (G[0] !== K[0]) G.unshift({ ...K[0]!, look: G[0]!.look });
    if (G[G.length - 1] !== K[K.length - 1]) {
      G.push({ ...K[K.length - 1]!, look: G[G.length - 1]!.look });
    }
    const points = G.map((k) =>
      'point' in k.look
        ? new Vector3(...k.look.point)
        : 'object' in k.look
          ? (
              find(k.look.object)?.clone() ?? new Vector3(...k.pos).add(new Vector3(0, 0, -100))
            ).add(new Vector3(...(k.look.offset ?? [0, 0, 0])))
          : null,
    );
    const d = tracks(3);
    const last = new Vector3(0, 0, -1);
    const toward = (k: number, i: number, out: Vector3) => {
      const point = points[k];
      if (point) return out.copy(point).sub(pos(i, b)).normalize();
      pos(i + Math.round((G[k]!.look as { ahead: number }).ahead * RATE), out).sub(pos(i, b));
      return out.length() > 0.5 ? out.normalize() : out.copy(last);
    };
    const x = new Vector3();
    const y = new Vector3();
    const turn = new Quaternion();
    for (let i = 0; i < n; i++) {
      const t = time(i);
      let k = 0;
      while (k < G.length - 2 && t >= G[k + 1]!.t) k++;
      const u = swell((t - G[k]!.t) / (G[k + 1]!.t - G[k]!.t));
      toward(k, i, x);
      toward(k + 1, i, y);
      turn.setFromUnitVectors(x, y);
      x.applyQuaternion(new Quaternion().slerp(turn, u));
      last.copy(x);
      d[0]![i] = x.x;
      d[1]![i] = x.y;
      d[2]![i] = x.z;
    }
    soften(d, SOFT_TURN);

    // lean: how hard the flight itself is turning, taken from its own curve and rounded off
    const lean = new Float64Array(n);
    const W = 6;
    for (let i = 0; i < n; i++) {
      pos(i, a);
      pos(i - W, x);
      pos(i + W, y);
      const vx = y.x - x.x;
      const vz = y.z - x.z;
      const v = Math.hypot(vx, vz) / ((2 * W) / RATE);
      pos(i - 2 * W, x);
      const h0 = Math.atan2(a.x - x.x, a.z - x.z);
      pos(i + 2 * W, y);
      let w = Math.atan2(y.x - a.x, y.z - a.z) - h0;
      w = Math.atan2(Math.sin(w), Math.cos(w)) / ((2 * W) / RATE);
      lean[i] =
        v < 4
          ? 0
          : Math.max(-0.3, Math.min(0.3, Math.atan((v * w) / 9.8) * 0.3)) *
            Math.min(1, (v - 4) / 40);
    }
    soften([lean], 0.8);
    const of = (f: (k: Key) => number) => monotone(times, K.map(f));
    const fov = of((k) => k.fov);
    const shift = of((k) => k.shift ?? 0);
    const focus = of((k) => k.focus ?? 0);
    const roll = of((k) => k.roll ?? 0);
    const m = new Matrix4();
    const zero = new Vector3();
    const tilt = new Quaternion();
    const axis = new Vector3(0, 0, 1);
    const prev = new Quaternion();
    for (let i = 0; i < n; i++) {
      const t = time(i);
      x.set(d[0]![i]!, d[1]![i]!, d[2]![i]!).normalize();
      turn
        .setFromRotationMatrix(m.lookAt(zero, x, UP))
        .multiply(tilt.setFromAxisAngle(axis, lean[i]! + (roll(t) * Math.PI) / 180));
      if (i && turn.dot(prev) < 0) turn.set(-turn.x, -turn.y, -turn.z, -turn.w);
      prev.copy(turn);
      [turn.x, turn.y, turn.z, turn.w].forEach((e, j) => {
        this.q[j]![i] = e;
      });
      this.c[0]![i] = fov(t);
      this.c[1]![i] = shift(t);
      this.c[2]![i] = focus(t);
      pos(i - 1, a);
      pos(i + 1, b);
      this.v[i] = (a.distanceTo(b) * RATE) / (i && i < n - 1 ? 2 : 1);
    }
    soften(this.c, 0.5);
    if ([...this.p, ...this.q, ...this.c].some((c) => c.some((v) => !Number.isFinite(v)))) {
      throw new Error(`Path "${file.name}" has an undefined pose`);
    }
  }
  /** The camera at `t` seconds. */
  at(t: number, out: Pose): Pose {
    const f = Math.min(1, Math.max(0, t / this.duration)) * (this.n - 1);
    const i = Math.min(this.n - 2, Math.floor(f));
    const u = f - i;
    const mix = (c: Float64Array) => c[i]! + (c[i + 1]! - c[i]!) * u;
    out.pos.set(mix(this.p[0]!), mix(this.p[1]!), mix(this.p[2]!));
    out.turn.set(mix(this.q[0]!), mix(this.q[1]!), mix(this.q[2]!), mix(this.q[3]!)).normalize();
    out.fov = mix(this.c[0]!);
    out.shift = mix(this.c[1]!);
    out.focus = mix(this.c[2]!);
    out.speed = mix(this.v);
    return out;
  }
}

export async function loadPath(name: string, find?: Finder): Promise<Path> {
  const r = await fetch(`${files.base}paths/${name}.json`);
  if (!r.ok) throw new Error(`Path "${name}" is missing (${r.status})`);
  return new Path((await r.json()) as PathFile, find);
}
