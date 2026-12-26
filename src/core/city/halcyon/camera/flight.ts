import { Matrix4, Quaternion, Vector3, type Group, type PerspectiveCamera } from 'three/webgpu';
import { withinWorld } from '../city/limit';
import type { Walls } from '../city/walls';
/** What the pilot asks for, each from -1 to 1: speed up or slow down, turn right or left, climb or descend. */
export interface Stick {
  go: number;
  turn: number;
  climb: number;
}
/** Metres per second when left to itself, and flat out. */
export const CRUISE = 26;
export const BOOST = 145;
export const REVERSE = 46;
/** Holding back brakes first. Held this long while moving it goes on into reverse; from a standstill it takes only a moment, so that a tap still just stops. */
const HOLD = 2;
const TAP = 0.45;
/** The car is three balls in a row: long enough to scrape its nose and tail, slim enough for a gap a little wider than itself. */
const BALLS = [0, 2.3, -2.3] as const;
const R = 1.7;
const STEP = 0.9;
/** The lens behind it. */
const NARROW = 54;
const WIDE = 66;
const UP = new Vector3(0, 1, 0);
const ease = (k: number, dt: number): number => 1 - Math.exp(-k * dt);
const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
const mix = (a: number, b: number, k: number): number => a + (b - a) * k;

/** The Meteor in the visitor's hands: heavy, forgiving, and never inside a wall. Everything runs in small steps, so the same input always flies the same way. */
export class Flight {
  readonly pos = new Vector3();
  yaw = 0;
  speed = 0;
  /** Lean into the turn, and nose up or down, for the eye only. */
  bank = 0;
  nose = 0;
  /** True in a step in which it touched something. */
  scraped = false;
  private vel = new Vector3();
  private rate = 0;
  private rise = 0;
  private rolling = false;
  private pull = 0;
  private wait = HOLD;
  /** True while it flies backwards on purpose. */
  backing = false;
  private safe = new Vector3();
  private push = new Vector3();
  private p = new Vector3();
  private d = new Vector3();
  private camYaw = 0;
  private dist = 11;
  private free = 1;
  private fov = NARROW;
  private height = 3.1;
  private q = new Quaternion();
  private m = new Matrix4();
  private eye = new Vector3();
  private look = new Vector3();
  private from = new Vector3();
  constructor(readonly walls: Walls) {}
  /** Puts the car somewhere, at rest. If there is no room it moves to the nearest place that has some. */
  start(pos: Vector3, yaw: number): void {
    this.pos.copy(pos);
    this.yaw = this.camYaw = yaw;
    this.speed = this.rate = this.rise = this.bank = this.nose = 0;
    this.vel.set(0, 0, 0);
    this.rolling = this.backing = false;
    this.pull = 0;
    this.dist = 11;
    this.free = 1;
    this.fov = NARROW;
    for (let k = 0; k < 24 && !this.settle(); k++) this.pos.y += 3;
    this.safe.copy(this.pos);
  }
  heading(out: Vector3, yaw = this.yaw): Vector3 {
    return out.set(-Math.sin(yaw), 0, -Math.cos(yaw));
  }

  step(dt: number, s: Stick): void {
    this.scraped = false;
    if (dt <= 0) return;
    const fast = Math.min(1, Math.max(0, this.speed) / BOOST);
    // hands off, it goes on at a stroll; pulled back, it stops and hovers
    if (s.go > 0.05) this.rolling = true;
    else if (s.go < -0.05) this.rolling = false;
    if (s.go < -0.05) {
      if (!this.pull) this.wait = this.speed > 3 ? HOLD : TAP;
      this.pull += dt;
    } else this.pull = 0;
    this.backing = this.pull > this.wait && this.speed < 4;
    const want =
      s.go > 0.05
        ? mix(CRUISE, BOOST, s.go)
        : s.go < -0.05
          ? this.backing
            ? REVERSE * s.go
            : 0
          : this.rolling
            ? CRUISE
            : 0;
    this.speed +=
      (want - this.speed) *
      ease(
        this.backing ? 1.1 : s.go < 0 || this.speed < -0.5 ? 1.7 : want > this.speed ? 0.62 : 0.75,
        dt,
      );
    this.rate += (-s.turn * mix(1.45, 0.72, fast) - this.rate) * ease(4.2, dt);
    this.yaw = wrap(this.yaw + this.rate * dt);
    this.rise += (s.climb * (9 + Math.abs(this.speed) * 0.34) - this.rise) * ease(2.8, dt);
    // the body follows its nose with a little delay: that is the weight
    this.heading(this.d).multiplyScalar(this.speed);
    this.d.y = this.rise;
    this.vel.lerp(this.d, ease(3.6, dt));
    this.move(dt);
    this.bank +=
      (Math.max(-0.75, Math.min(0.75, this.rate * mix(0.3, 0.85, fast))) - this.bank) * ease(4, dt);
    this.nose +=
      (Math.atan2(this.rise, Math.max(22, Math.abs(this.speed))) * 0.75 - this.nose) *
      ease(3.4, dt);
  }
  private move(dt: number): void {
    const n = Math.max(1, Math.ceil((this.vel.length() * dt) / STEP));
    for (let i = 0; i < n; i++) {
      // the edge of the world comes first: it must never press the car into a wall afterwards
      this.pos.addScaledVector(this.vel, dt / n);
      if (withinWorld(this.pos)) {
        if (this.pos.y <= 3.5 && this.rise < 0) {
          this.rise = 0;
          this.vel.y = Math.max(0, this.vel.y);
        }
      }
      if (this.settle()) this.safe.copy(this.pos);
      else {
        this.pos.copy(this.safe);
        this.vel.set(0, 0, 0);
        this.speed = 0;
        this.rise = 0;
        this.settle();
        return;
      }
    }
  }
  /** Works the car out of every wall it touches, and lets it slide along them. False if it is wedged. */
  private settle(): boolean {
    for (let k = 0; k < 8; k++) {
      let clear = true;
      for (const o of BALLS) {
        this.heading(this.p).multiplyScalar(o).add(this.pos);
        this.push.set(0, 0, 0);
        if (!this.walls.free(this.p, R, this.push)) return false;
        const l = this.push.length();
        if (l < 2e-3) continue;
        clear = false;
        this.scraped = true;
        this.pos.add(this.push);
        this.push.divideScalar(l);
        const into = this.vel.dot(this.push);
        if (into < 0) {
          const v = this.vel.length();
          this.vel.addScaledVector(this.push, -into);
          if (v > 0.1) this.speed *= 1 - 0.55 * (-into / v) ** 1.5 * 0.4;
        }
      }
      if (clear) return true;
    }
    return BALLS.every(
      (o) => this.walls.gap(this.heading(this.p).multiplyScalar(o).add(this.pos), R) > R - 0.12,
    );
  }
  /** Places the car's model. `bob` keeps it breathing when it hovers. */
  dress(g: Group, time: number): void {
    g.visible = true;
    g.position.copy(this.pos);
    g.position.y +=
      Math.sin(time * 1.3) * 0.07 * (1 - Math.min(1, Math.abs(this.speed) / 30)) - 0.55;
    this.q.setFromAxisAngle(UP, this.yaw);
    g.quaternion
      .copy(this.q)
      .multiply(this.q.setFromAxisAngle(this.d.set(1, 0, 0), this.nose))
      .multiply(this.q.setFromAxisAngle(this.d.set(0, 0, 1), this.bank));
  }
  /** The camera behind: it trails the turns, falls back and widens with speed, and comes closer when a wall is in its way. */
  follow(cam: PerspectiveCamera, dt: number): void {
    const fast = Math.min(1, Math.max(0, this.speed) / BOOST) ** 0.8;
    this.camYaw = wrap(this.camYaw + wrap(this.yaw - this.camYaw) * ease(3.1, dt));
    this.dist += ((this.speed < -6 ? 16.5 : mix(11, 14.5, fast)) - this.dist) * ease(2, dt);
    this.fov += (mix(NARROW, WIDE, fast) - this.fov) * ease(2.2, dt);
    this.height += (3.1 - this.rise * 0.07 - this.height) * ease(2.4, dt);
    this.from.copy(this.pos);
    this.from.y += 0.7;
    this.heading(this.d, this.camYaw); // a tall screen sees less to the sides, and keeps its lower third for the controls
    const tall = Math.max(0, Math.min(1, (1.15 - cam.aspect) / 0.6));
    this.eye.copy(this.pos).addScaledVector(this.d, -this.dist * (1 + tall * 0.75));
    this.eye.y += this.height + tall * 1.2;
    this.eye.y = Math.max(1.4, this.eye.y);
    const t = this.walls.reach(this.from, this.eye, 0.75);
    this.free = t < this.free ? t : this.free + (t - this.free) * ease(2.5, dt);
    this.eye.lerpVectors(this.from, this.eye, Math.min(t, this.free));
    this.heading(this.d).multiplyScalar(13);
    this.look.copy(this.pos).add(this.d);
    this.look.y += 0.8 - tall * 8.5 + this.nose * 7;
    this.m.lookAt(this.eye, this.look, UP);
    cam.position.copy(this.eye);
    cam.quaternion
      .setFromRotationMatrix(this.m)
      .multiply(this.q.setFromAxisAngle(this.d.set(0, 0, 1), this.bank * 0.22));
    if (Math.abs(cam.fov - this.fov) > 0.01 || cam.filmOffset) {
      cam.fov = this.fov;
      cam.filmOffset = 0;
      cam.updateProjectionMatrix();
    }
  }
}
