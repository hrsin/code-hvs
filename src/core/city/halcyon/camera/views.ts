import { Matrix4, Quaternion, Vector3, type PerspectiveCamera } from 'three/webgpu';
import type { Walls } from '../city/walls';
import type { ViewId } from '../play-types';
import { type Flight, TOP } from './flight';
import { clamp, ease, mix, Spring } from './spring';

/** Where a view stands about the car: degrees off its tail and above it, metres away (at a stroll and flat out), metres ahead of the car that it looks at, and the lens. */
interface View {
  id: ViewId;
  off: number;
  up: number;
  far: readonly [number, number];
  ahead: number;
  fov: number;
  /** Share of the car's climb that the camera follows, and of its lean. */
  climb: number;
  lean: number;
}
const VIEWS: readonly View[] = [
  { id: 'chase', off: 0, up: 15, far: [11.5, 14], ahead: 13, fov: 55, climb: 0.6, lean: 0.2 },
  { id: 'seat', off: 0, up: 12, far: [9, 9], ahead: 13, fov: 64, climb: 1, lean: 0.6 },
  { id: 'above', off: 40, up: 44, far: [34, 44], ahead: 6, fov: 46, climb: 0.2, lean: 0 },
  { id: 'side', off: 62, up: 3, far: [11, 12.5], ahead: 2.2, fov: 48, climb: 0.5, lean: 0.1 },
];
/** The seat: over the foot of the windscreen, so that the bonnet lies ahead and nothing of the body is in the way. */
const SEAT = new Vector3(0, 0.84, -1.25);
const DEG = Math.PI / 180;
const UP = new Vector3(0, 1, 0);
/** Clear air round the lens, and how close a wall may come before the camera gives way at once. */
const CLEAR = 0.9;
const TIGHT = 0.4;

/**
 * The camera of free flight. Every view but the seat is a place on a ball round the car, so going from one to the next
 * is a sweep round it, and can be changed halfway. `calm`: for those who asked for less motion.
 */
export class Views {
  at = 0;
  private off = new Spring(0, 4.6);
  private up = new Spring(0, 4.6);
  private far = new Spring(0, 4.6);
  private ahead = new Spring(0, 4.6);
  private fov = new Spring(0, 4.6);
  private climb = new Spring(0, 4.6);
  private lean = new Spring(0, 4.6);
  private seat = new Spring(0, 5.5);
  /** The side a view stands on: 1 is the right one. It begins on the left, which keeps the car clear of the panel. */
  private hand = new Spring(-1, 3.4);
  private right = -1;
  private shut = 0;
  private yaw = new Spring(0, 8);
  private pitch = new Spring(0, 7);
  private free = 1;
  private from = new Vector3();
  private eye = new Vector3();
  private look = new Vector3();
  private d = new Vector3();
  private m = new Matrix4();
  private q = new Quaternion();
  private turn = new Quaternion();
  constructor(
    private walls: Walls,
    private calm: boolean,
  ) {}
  get id(): ViewId {
    return VIEWS[this.at]!.id;
  }
  start(yaw: number): void {
    this.at = 0;
    this.yaw.set(yaw);
    this.pitch.set(0);
    this.right = -1;
    this.hand.set(-1);
    this.free = 1;
    this.shut = 0;
    this.settle(0, true);
  }
  next(): void {
    this.at = (this.at + 1) % VIEWS.length;
    if (this.calm) this.settle(0, true);
  }
  /** Brings the numbers of the chosen view in; at once, when it is a cut. */
  private settle(dt: number, cut = false, fast = 0, kick = 0, backing = false): void {
    const v = VIEWS[this.at]!;
    const goals: [Spring, number][] = [
      [this.off, v.off],
      [this.up, v.up],
      [this.far, mix(v.far[0], v.far[1], fast) + kick * 1.6 + (backing ? 4.5 : 0)],
      [this.ahead, v.ahead],
      [this.fov, v.fov + (this.calm ? 0 : fast * 6 + kick * 9)],
      [this.climb, v.climb],
      [this.lean, this.calm ? 0 : v.lean],
      [this.seat, v.id === 'seat' ? 1 : 0],
    ];
    for (const [s, g] of goals) {
      if (cut) s.set(g);
      else s.to(g, dt);
    }
  }
  /** A place on the ball round the car. */
  private place(out: Vector3, hand: number, far: number, tall: number): Vector3 {
    const up = Math.max(-1.2, Math.min(1.3, this.up.x * DEG - this.pitch.x * this.climb.x));
    const a = this.yaw.x + this.off.x * DEG * hand;
    const c = Math.cos(up) * far;
    out.set(Math.sin(a) * c, Math.sin(up) * far + tall * 1.2, Math.cos(a) * c).add(this.from);
    out.y = Math.max(1.4, out.y);
    return out;
  }
  follow(cam: PerspectiveCamera, f: Flight, dt: number): void {
    const fast = clamp(f.speed / TOP, 0, 1);
    this.settle(dt, false, fast, f.kick, f.speed < -4);
    this.yaw.turn(f.yaw, dt);
    this.pitch.to(f.pitch, dt);
    this.hand.to(this.right, dt);
    // a tall screen sees less to the sides, and keeps its lower third for the controls
    const tall = clamp((1.15 - cam.aspect) / 0.6, 0, 1);
    this.from.copy(f.pos);
    this.from.y += 0.7;
    const far = this.far.x * (1 + tall * 0.75);
    this.place(this.eye, this.hand.x, far, tall);
    const seat = clamp(this.seat.x, 0, 1);
    if (seat < 0.995) this.clear(far, tall, dt);

    f.heading(this.d, f.yaw, f.pitch).multiplyScalar(this.ahead.x);
    this.look.copy(f.pos).add(this.d);
    this.look.y += 0.9 - tall * 8.5;
    this.m.lookAt(this.eye, this.look, UP);
    this.turn.setFromRotationMatrix(this.m);
    this.turn.multiply(this.q.setFromAxisAngle(this.d.set(0, 0, 1), f.bank * this.lean.x));
    if (seat > 0.005) this.sit(f, seat);
    cam.position.copy(this.eye);
    cam.quaternion.copy(this.turn);
    if (Math.abs(cam.fov - this.fov.x) > 0.01 || cam.filmOffset) {
      cam.fov = this.fov.x;
      cam.filmOffset = 0;
      cam.updateProjectionMatrix();
    }
  }
  /** Keeps the lens out of walls. It comes closer quickly but not in a jump, and falls back slowly. */
  private clear(far: number, tall: number, dt: number): void {
    const t = this.walls.reach(this.from, this.eye, CLEAR);
    this.free += (t - this.free) * ease(t < this.free ? 16 : 2.2, dt);
    this.look.copy(this.eye);
    this.eye.lerpVectors(this.from, this.look, this.free);
    if (this.free > t + 0.01 && this.walls.gap(this.eye, TIGHT) < TIGHT) {
      this.free = t;
      this.eye.lerpVectors(this.from, this.look, t);
    }
    // a view from the side with no room there looks whether the other side has some
    this.shut = t < 0.5 && this.off.x > 20 ? this.shut + dt : 0;
    if (this.shut > 0.7) {
      this.shut = 0;
      if (this.walls.reach(this.from, this.place(this.look, -this.right, far, tall), CLEAR) > 0.75)
        this.right = -this.right;
    }
  }
  /** Into the seat and out of it, in an arc over the roof. */
  private sit(f: Flight, seat: number): void {
    this.q.setFromAxisAngle(UP, f.yaw);
    this.q.multiply(this.turnBy(1, 0, f.nose)).multiply(this.turnBy(0, 1, f.bank * this.lean.x));
    this.look.copy(SEAT).applyQuaternion(this.q).add(f.pos);
    const u = seat > 0.995 ? 1 : seat;
    this.eye.lerp(this.look, u);
    this.eye.y += Math.sin(Math.PI * u) * 1.7;
    this.turn.slerp(this.q, u);
  }
  private r = new Quaternion();
  private turnBy(x: number, z: number, a: number): Quaternion {
    return this.r.setFromAxisAngle(this.d.set(x, 0, z), a);
  }
}
