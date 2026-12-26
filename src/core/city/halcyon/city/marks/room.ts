import {
  AdditiveBlending,
  type Camera,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicNodeMaterial,
  NormalBlending,
  PlaneGeometry,
  type Texture,
} from 'three/webgpu';
import { Obsidian } from './obsidian';
import { type N, T } from '../../engine/tsl';
import { Screens } from './screens';
import type { Kit } from '../kit';
import { Rng } from '../../engine/rng';
import { GATE, shell, windowWall } from './room/shell';
import { deskCorner } from './room/desk';
import { bedCorner, bookShelves, deskChair } from './room/furniture';
import { smallComforts, wallPoster } from './room/comforts';
import { lightOnly, U } from '../../engine/air';
import { contactShade } from './room/glass';
import { ROOM_AT } from './room/plan';

const {
  uniform,
  fract,
  sin,
  dot,
  vec2,
  Fn,
  uv,
  float,
  floor,
  smoothstep,
  step,
  length,
  max,
  abs,
  mix,
  vec4,
  normalize,
  positionWorld,
  cameraPosition,
  normalWorld,
  reflect,
  min,
  vec3,
  exp,
} = T;

export const ROOM = { x0: -315.5, x1: -304.5, z0: -250, z1: -241, floor: 468, h: 6.4 } as const;

/** Contact: a double-height room near the top of the black tower, glass from floor to ceiling on two sides, with the whole Herald in its window. Local axes: x east, z south, floor at 0, middle of the floor at the origin. */
export class Room {
  readonly group = new Group();
  /** The tower itself: seen from anywhere. */
  readonly outside = new Group();
  private tower: Obsidian;
  private leaves: Mesh[] = [];
  private film!: Mesh;
  private near = uniform(99).setGroup(T.renderGroup!);
  readonly screens = new Screens();
  private bin: { dispose(): void }[] = [];
  /** `k` holds the tower, seen from anywhere; `inside` holds the room, drawn only from close by. */
  constructor(outer: Kit, k: Kit, scans: Texture) {
    const rng = new Rng(9);
    this.tower = new Obsidian(outer, scans, rng);
    this.outside.add(this.tower.group);
    const back = k.at(...ROOM_AT);
    shell(k);
    windowWall(k, rng);
    deskCorner(k, rng);
    deskChair(k);
    bedCorner(k, rng);
    bookShelves(k, rng);
    smallComforts(k, rng);
    back();
    this.group.position.set(...ROOM_AT);
    this.rain();
    this.panes();
    wallPoster(this.group, this.bin);
    contactShade(this.bin, this.group);
    this.screens.add(this.group, 'bus', 1.24, 0.5, (m) => {
      m.position.set(2.7, 1.36, -3.16);
      m.rotation.x = -0.06;
    });
    this.screens.add(this.group, 'scan', 0.62, 0.42, (m) => {
      m.position.set(1.62, 1.3, -2.99);
      m.rotation.set(-0.06, 0.42, 0, 'YXZ');
    });
    this.screens.add(this.group, 'build', 0.62, 0.42, (m) => {
      m.position.set(3.78, 1.3, -2.99);
      m.rotation.set(-0.06, -0.42, 0, 'YXZ');
    });
  }

  /** Rain on the window: beads that sit, and drops that gather, run and leave a wet track. Each shows the city upside down, as a real one does. */
  private rain(): void {
    const g = new PlaneGeometry(10.9, 6.2);
    const m = new MeshBasicNodeMaterial({
      transparent: true,
      depthWrite: false,
      blending: NormalBlending,
    });
    const hash = (p: N): N => fract(sin(dot(p, vec2(127.1, 311.7))).mul(43758.5453));
    lightOnly(m);
    const c = Fn(() => {
      const p = uv().mul(vec2(10.9, 6.2)).toVar();
      const n = vec2(0).toVar();
      const wet = float(0).toVar();
      const track = float(0).toVar();
      for (const [size, keep] of [
        [0.06, 0.16],
        [0.028, 0.3],
      ] as const) {
        const q = p.div(size);
        const id = floor(q);
        const h = hash(id.add(size * 1000));
        const o = fract(q)
          .sub(0.5)
          .sub(vec2(h.sub(0.5), hash(id.add(7)).sub(0.5)).mul(0.5));
        const life = fract(h.mul(9).add(U.time.mul(0.018)));
        const r = h
          .mul(0.2)
          .add(0.13)
          .mul(smoothstep(1, 0.75, life))
          .mul(smoothstep(0, 0.1, life));
        const k = step(h, keep);
        const d = smoothstep(r, r.mul(0.72), length(o)).mul(k);
        n.addAssign(o.div(r.max(0.01)).mul(d));
        wet.assign(max(wet, d));
      }
      for (const [w, tall, pace] of [
        [0.16, 1.5, 0.12],
        [0.1, 1.0, 0.2],
      ] as const) {
        const col = floor(p.x.div(w));
        const hc = hash(vec2(col, w * 100));
        const y = p.y
          .add(U.time.mul(pace).mul(hc.add(0.45)))
          .div(tall)
          .add(hc.mul(9));
        const id = vec2(col, floor(y));
        const h = hash(id);
        const slip = fract(y);
        const run = slip.add(sin(U.time.mul(1.3).add(h.mul(40))).mul(0.012));
        const wob = sin(p.y.mul(11).add(h.mul(30)))
          .mul(0.12)
          .add(h.sub(0.5).mul(0.44));
        const x = fract(p.x.div(w)).sub(0.5).sub(wob).mul(w);
        const yy = run.sub(0.22).mul(tall);
        const r = float(w * 0.13).mul(h.mul(0.6).add(0.7));
        const on = step(0.38, h);
        const o = vec2(x, yy.mul(select2(yy)));
        const d = smoothstep(r, r.mul(0.7), length(o)).mul(on);
        const tail = smoothstep(r.mul(0.62), r.mul(0.3), abs(x))
          .mul(smoothstep(0, 0.02, yy))
          .mul(smoothstep(tall * 0.72, 0, yy))
          .mul(on);
        n.assign(mix(n, o.div(r), d));
        wet.assign(max(wet, d));
        track.assign(max(track, tail));
      }
      const sky = mix(U.horizon, U.zenith, 0.55).mul(0.8);
      const town = U.street.mul(0.3).add(U.haze.mul(1.5)).add(sky.mul(0.25));
      const flip = smoothstep(-0.75, 0.6, n.y);
      const body = mix(sky, town, flip).mul(float(1).sub(length(n).pow(4).mul(0.75).clamp(0, 0.9)));
      const spark = smoothstep(0.3, 0.05, length(n.sub(vec2(-0.32, 0.42)))).mul(0.5);
      const a = wet.mul(0.52).add(track.mul(0.2)).mul(U.rain);
      return vec4(mix(U.haze.mul(1.1), body.add(sky.mul(spark)), wet), a);
    })();
    m.colorNode = c.rgb;
    m.opacityNode = c.a;
    const q = new Mesh(g, m);
    q.position.set(0, 3.2, -4.4);
    q.renderOrder = 23;
    const e = new Mesh(g, m);
    e.position.set(5.4, 3.2, 0.9);
    e.rotation.y = -Math.PI / 2;
    e.renderOrder = 23;
    this.side = e;
    this.group.add(q, e);
    this.bin.push(g, m);
  }

  private side!: Mesh;
  /** The sheets of glass, which mirror a little of the sky; and the one the camera passes through: two leaves that draw aside, with a film of light left standing in the frame. */
  private panes(): void {
    const m = new MeshBasicNodeMaterial({
      transparent: true,
      depthWrite: false,
      side: DoubleSide,
      blending: NormalBlending,
    });
    lightOnly(m);
    const v = normalize(positionWorld.sub(cameraPosition));
    const n = normalize(normalWorld);
    const r = reflect(v, n);
    const f = float(1)
      .sub(abs(dot(v, n)))
      .pow(4)
      .mul(0.5)
      .add(0.035);
    const sky = mix(U.horizon, U.zenith, smoothstep(-0.1, 0.6, r.y)).mul(U.cool);
    const rim = min(uv().x, uv().x.oneMinus());
    const lamp = vec3(1, 0.6, 0.3)
      .mul(U.lamps)
      .mul(smoothstep(0.5, 0.95, uv().y))
      .mul(0.25);
    m.colorNode = sky.add(lamp);
    m.opacityNode = f;
    void rim;
    this.bin.push(m);
    const sheet = (w: number, x: number, z: number, side: boolean): Mesh => {
      const g = new PlaneGeometry(w, 6.24);
      const q = new Mesh(g, m);
      q.position.set(x, 3.2, z);
      if (side) q.rotation.y = -Math.PI / 2;
      q.renderOrder = 22;
      this.group.add(q);
      this.bin.push(g);
      return q;
    };
    for (const [a, b] of [
      [-5.45, -2.9],
      [-2.9, -0.35],
      [-0.35, 2.15],
      [2.15, 5.45],
    ] as const) {
      sheet(b - a - 0.05, (a + b) / 2, -4.46, false);
    }
    const z0 = GATE.z - GATE.w / 2;
    const z1 = GATE.z + GATE.w / 2;
    sheet(z0 + 4.4, 5.46, (z0 - 4.45) / 2, true);
    sheet(4.4 - z1, 5.46, (z1 + 4.45) / 2, true);
    // the leaves: clear glass with a lit edge where they meet
    const edge = new MeshBasicNodeMaterial({
      transparent: true,
      depthWrite: false,
      side: DoubleSide,
      blending: AdditiveBlending,
    });
    lightOnly(edge);
    const e = uv();
    const d = min(min(e.x, e.x.oneMinus()).mul(GATE.w / 2), min(e.y, e.y.oneMinus()).mul(6.2));
    const awake = smoothstep(42, 8, abs(this.near));
    edge.colorNode = vec3(0.4, 0.86, 1)
      .mul(
        smoothstep(0.045, 0.015, d)
          .mul(1.1)
          .add(exp(d.mul(-9)).mul(0.3))
          .add(f.mul(0.35)),
      )
      .mul(awake.mul(0.9).add(0.1))
      .mul(U.lamps.mul(0.6).add(0.4));
    this.bin.push(edge);
    for (const s of [-1, 1]) {
      const g = new PlaneGeometry(GATE.w / 2, 6.2);
      const q = new Mesh(g, edge);
      q.position.set(5.5, 3.2, GATE.z + (s * GATE.w) / 4);
      q.rotation.y = -Math.PI / 2;
      q.renderOrder = 24;
      this.group.add(q);
      this.leaves.push(q);
      this.bin.push(g);
    }
    // the film: rings run out from the point where the camera will cross, and break as it goes through
    const film = new MeshBasicNodeMaterial({
      transparent: true,
      depthWrite: false,
      side: DoubleSide,
      blending: AdditiveBlending,
    });
    lightOnly(film);
    const p = uv().sub(vec2(0.5, 0.31)).mul(vec2(GATE.w, 6.2));
    const l = length(p);
    const s = this.near;
    const ring = sin(l.mul(7).sub(U.time.mul(7)).add(s.mul(1.4)))
      .mul(0.5)
      .add(0.5)
      .pow(5);
    const up = smoothstep(26, 5, s).mul(smoothstep(-0.2, 0.8, s));
    film.colorNode = vec3(0.3, 0.8, 1)
      .mul(
        ring
          .mul(0.2)
          .mul(exp(l.mul(-0.5)))
          .add(exp(l.sub(s.mul(0.5)).abs().mul(-5)).mul(0.5))
          .add(0.018),
      )
      .mul(up);
    const g = new PlaneGeometry(GATE.w, 6.2);
    this.film = new Mesh(g, film);
    this.film.position.set(5.46, 3.2, GATE.z);
    this.film.rotation.y = -Math.PI / 2;
    this.film.renderOrder = 25;
    this.group.add(this.film);
    this.bin.push(g, film);
  }

  /** How far the camera is from the glass it comes through: positive outside. The leaves open for it and close behind it, whichever way time runs. */
  private gate(cam: Camera): void {
    const g = this.group.position;
    const s = cam.position.x - (g.x + 5.46);
    const out = Math.hypot(
      Math.max(0, s),
      cam.position.y - (g.y + 1.8),
      cam.position.z - (g.z + GATE.z),
    );
    const ease = (a: number, b: number, x: number): number => {
      const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
      return t * t * (3 - 2 * t);
    };
    const open = s > 0 ? ease(24, 9, out) : ease(-3.3, -2, s);
    this.near.value = s > 0 ? out : s;
    this.leaves.forEach((q, i) => {
      const e = i ? 1 : -1;
      q.position.z = GATE.z + e * (GATE.w / 4 + open * GATE.w * 0.49);
      q.position.x = 5.5 + open * 0.06;
    });
    this.film.visible = s > -0.5 && out < 40;
    const across =
      Math.abs(cam.position.z - (g.z + GATE.z)) < 2.4 && Math.abs(cam.position.y - g.y - 2) < 4.4;
    U.pass.value = across ? Math.exp(-((s / 1.5) ** 2)) : 0;
    this.side.visible = true;
  }

  update(t: number, cam: Camera): void {
    this.gate(cam);
    if (cam.position.distanceToSquared(this.group.position) < 40 ** 2) this.screens.update(t);
  }
  dispose(): void {
    this.tower.dispose();
    this.outside.removeFromParent();
    this.bin.forEach((b) => b.dispose());
    this.screens.dispose();
    this.group.removeFromParent();
  }
}

/** Drops are longer above than below. */
const select2 = (y: N): N => mix(1.25, 0.62, step(0, y));
