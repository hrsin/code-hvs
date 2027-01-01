import { Quaternion, Vector3, type Group } from 'three/webgpu';
import { WORLD, withinWorld } from '../city/limit';
import { floorAt } from '../city/river-plan';
import type { Walls } from '../city/walls';
import { clamp, ease, mix, Spring, wrap } from './spring';
/** What the pilot asks for, each from -1 to 1: faster or slower, turn right or left, nose up or down, rise or sink straight. */
export interface Stick {
  go: number;
  turn: number;
  pitch: number;
  lift: number;
  boost: boolean;
}
export const still = (): Stick => ({ go: 0, turn: 0, pitch: 0, lift: 0, boost: false });
/** Metres per second when left to itself, flat out, with the boost, and backwards. */
export const CRUISE = 26;
export const TOP = 90;
export const BOOST = 170;
export const REVERSE = 34;
/** Steepest climb and dive, in radians: 50 degrees. Past that the horizon is lost. */
export const STEEP = 0.87;
/** Seconds the car stands still under a held brake before it backs up, so that braking ends in a stop. */
const TURNABOUT = 0.35;
/** The car is three balls in a row: long enough to scrape its nose and tail, slim enough for a gap a little wider than itself. */
const BALLS = [0, 2.3, -2.3] as const;
const R = 1.7;
const STEP = 0.9;
/** Longest step of the sum, in seconds, and how often the car feels for walls ahead. */
const TICK = 1 / 120;
const FEEL = 1 / 15;
const UP = new Vector3(0, 1, 0);

/** The Meteor in the visitor's hands: quick to answer, forgiving, and never inside a wall. Everything runs in small steps, so the same input always flies the same way. */
export class Flight {
  readonly pos = new Vector3();
  yaw = 0;
  /** Where the nose points, up or down. The car goes there. */
  pitch = 0;
  speed = 0;
  /** Lean into the turn, and the nose as it is drawn, for the eye only. */
  bank = 0;
  nose = 0;
  /** How much of the boost is lit, 0 to 1. */
  kick = 0;
  /** True in a step in which it touched something. */
  scraped = false;
  /** True while it flies backwards on purpose. */
  backing = false;
  private vel = new Vector3();
  private thrust = 0;
  private rate = new Spring(0, 9);
  private tilt = new Spring(0, 7);
  private lean = new Spring(0, 7);
  private rise = new Spring(0, 7);
  private burn = new Spring(0, 5);
  private rolling = false;
  private stood = 0;
  /** What steers it clear of walls: gently before it reaches them, and along them once it touches. */
  private shy = 0;
  private along = 0;
  private feel = 0;
  private side = 1;
  /** Seconds it has been pressed into a corner, and those left in which it tries the other way out of it. */
  private pinned = 0;
  private other = 0;
  /** Seconds for which a floor or a ceiling it has just touched keeps the nose off it. */
  private floor = 0;
  private roof = 0;
  private hit = new Vector3();
  private safe = new Vector3();
  private push = new Vector3();
  private p = new Vector3();
  private d = new Vector3();
  private q = new Quaternion();
  constructor(readonly walls: Walls) {}
  /** Puts the car somewhere, at rest. If there is no room it moves to the nearest place that has some. */
  start(pos: Vector3, yaw: number): void {
    this.pos.copy(pos);
    this.yaw = yaw;
    this.speed = this.pitch = this.bank = this.nose = this.kick = 0;
    for (const s of [this.rate, this.tilt, this.lean, this.rise, this.burn]) s.set(0);
    this.thrust = this.shy = this.along = this.floor = this.roof = this.stood = 0;
    this.pinned = this.other = 0;
    this.vel.set(0, 0, 0);
    this.rolling = this.backing = false;
    for (let k = 0; k < 24 && !this.settle(); k++) this.pos.y += 3;
    this.safe.copy(this.pos);
  }
  /** Ahead along the nose, or level. */
  heading(out: Vector3, yaw = this.yaw, pitch = 0): Vector3 {
    const c = Math.cos(pitch);
    return out.set(-Math.sin(yaw) * c, Math.sin(pitch), -Math.cos(yaw) * c);
  }

  step(dt: number, s: Stick): void {
    this.scraped = false;
    if (dt <= 0) return;
    const n = Math.ceil(dt / TICK - 1e-6);
    for (let i = 0; i < n; i++) this.tick(dt / n, s);
  }
  private tick(h: number, s: Stick): void {
    this.throttle(h, s);
    const fast = clamp(this.speed / TOP, 0, 1);
    this.feel -= h;
    if (this.feel <= 0) {
      this.feel += FEEL;
      this.look();
    }
    // the pilot's own hand always outweighs the help
    const help = (this.shy + this.along) * (1 - 0.7 * Math.abs(s.turn));
    const was = this.rate.x;
    this.rate.to(-s.turn * mix(1.5, this.kick > 0.5 ? 0.72 : 0.95, fast) + help, h);
    this.yaw = wrap(this.yaw + ((was + this.rate.x) / 2) * h);

    // it levels out over the road or the water, and under the top of the world, and off whatever it has just touched
    const reach = Math.max(8, Math.abs(this.speed) * 0.9);
    const ground = floorAt(this.pos.x, this.pos.z, WORLD.low);
    const low = this.floor > 0 ? 0.05 : -Math.atan2(Math.max(0, this.pos.y - ground), reach);
    const high = this.roof > 0 ? -0.05 : Math.atan2(Math.max(0, WORLD.high - this.pos.y), reach);
    this.floor -= h;
    this.roof -= h;
    this.pitch = this.tilt.to(clamp(s.pitch * STEEP, low, high), h);
    this.rise.to(s.lift * (12 + Math.abs(this.speed) * 0.14), h);

    // the body follows its nose with a little delay: that is the weight
    this.heading(this.d, this.yaw, this.pitch).multiplyScalar(this.speed);
    this.d.y = Math.sin(this.pitch) * Math.abs(this.speed) + this.rise.x; // up is up, backwards too
    this.vel.lerp(this.d, ease(7.5, h));
    this.move(h);

    this.bank = this.lean.to(clamp(this.rate.x * mix(0.3, 0.72, fast), -0.7, 0.7), h);
    this.nose =
      this.pitch +
      Math.atan2(this.rise.x, Math.max(24, Math.abs(this.speed))) * 0.6 +
      clamp(this.thrust * 0.0007, -0.05, 0.06);
  }
  /** Speed: hands off it goes on at a stroll, braked it stops and hovers, and braked on from there it backs up. */
  private throttle(h: number, s: Stick): void {
    const brake = s.go < -0.05;
    const boost = s.boost && !brake;
    if (s.go > 0.05 || boost) this.rolling = true;
    else if (brake) this.rolling = false;
    this.stood = brake && (this.speed < 1.5 || this.backing) ? this.stood + h : 0;
    this.backing = this.stood > TURNABOUT;
    const want = boost
      ? BOOST
      : s.go > 0.05
        ? mix(CRUISE, TOP, s.go)
        : this.backing
          ? REVERSE * s.go
          : this.rolling
            ? CRUISE
            : 0;
    const k = brake ? (this.backing ? 1.3 : 2) : boost ? 1.35 : want > this.speed ? 1.05 : 0.8;
    // the push itself is eased too, so that no key gives a jolt
    this.thrust += (k * (want - this.speed) - this.thrust) * ease(8, h);
    this.speed += this.thrust * h;
    this.kick = this.burn.to(boost ? 1 : 0, h);
  }
  /** Two feelers ahead: the nearer a wall on one side, the more it leans to the other. */
  private look(): void {
    let want = 0;
    if (this.speed > 10) {
      const far = clamp(this.speed * 0.75, 14, 70);
      const free = (by: number): number =>
        this.walls.reach(
          this.pos,
          this.heading(this.d, this.yaw + by, this.pitch)
            .multiplyScalar(far)
            .add(this.pos),
          R,
        );
      const left = free(0.28);
      const right = free(-0.28);
      // where the way ahead is open it hardly helps: through a gate it would lean from one wall into the next
      const open = free(0) * 0.8;
      want = (left - right) * 0.3 * (1 - open); // more than this and it weaves down a street
      if (Math.abs(left - right) > 0.05 && this.other <= 0) this.side = Math.sign(left - right);
    }
    this.shy += (want - this.shy) * ease(16, FEEL);
  }
  private move(h: number): void {
    const n = Math.max(1, Math.ceil((this.vel.length() * h) / STEP));
    this.hit.set(0, 0, 0);
    for (let i = 0; i < n; i++) {
      // the edge of the world comes first: it must never press the car into a wall afterwards
      this.pos.addScaledVector(this.vel, h / n);
      const ground = floorAt(this.pos.x, this.pos.z, WORLD.low);
      if (withinWorld(this.pos) && this.pos.y <= ground + 0.1) {
        this.vel.y = Math.max(0, this.vel.y);
        this.rise.set(Math.max(0, this.rise.x));
      }
      if (this.settle()) this.safe.copy(this.pos);
      else {
        this.pos.copy(this.safe);
        this.vel.set(0, 0, 0);
        this.speed = this.thrust = 0;
        this.rise.set(0);
        this.settle();
        break;
      }
    }
    this.slide(h);
  }
  /** Against a wall the nose turns along it, so that nobody is left pushing at it; on a roof it lifts. */
  private slide(h: number): void {
    const n = this.hit;
    this.along *= Math.exp(-6 * h);
    this.other -= h;
    if (n.y > 0.7) this.floor = 0.3;
    else if (n.y < -0.7) this.roof = 0.3;
    else if (n.lengthSq() > 0) {
      const ahead = this.heading(this.d);
      if (ahead.x * n.x + ahead.z * n.z > -0.03 || this.speed < 0) return;
      const across = ahead.z * n.x - ahead.x * n.z;
      if (Math.abs(across) > 0.12 && this.other <= 0) this.side = Math.sign(across);
      this.pinned = this.speed < 8 ? this.pinned + h : 0;
      if (this.pinned > 0.6) {
        this.side = -this.side;
        this.pinned = 0;
        this.other = 1.8;
      }
      const along = Math.atan2(n.z, -n.x) + (this.side > 0 ? 0 : Math.PI);
      this.along = clamp(wrap(along - this.yaw) * 4, -1.4, 1.4);
    }
  }
  /** Works the car out of every wall it touches, and lets it slide along them. False if it is wedged. */
  private settle(): boolean {
    const ball = (o: number): Vector3 =>
      this.heading(this.p, this.yaw, this.pitch).multiplyScalar(o).add(this.pos);
    for (let k = 0; k < 8; k++) {
      let clear = true;
      for (const o of BALLS) {
        this.push.set(0, 0, 0);
        if (!this.walls.free(ball(o), R, this.push)) return false;
        const l = this.push.length();
        if (l < 2e-3) continue;
        clear = false;
        this.scraped = true;
        this.pos.add(this.push);
        this.push.divideScalar(l);
        this.hit.copy(this.push);
        const into = this.vel.dot(this.push);
        if (into < 0) {
          const v = this.vel.length();
          this.vel.addScaledVector(this.push, -into);
          if (v > 0.1) this.speed *= 1 - 0.2 * (-into / v) ** 1.5;
        }
      }
      if (clear) return true;
    }
    return BALLS.every((o) => this.walls.gap(ball(o), R) > R - 0.12);
  }
  /** Places the car's model. A slow bob keeps it breathing when it hovers. */
  dress(g: Group, time: number): void {
    g.visible = true;
    g.position.copy(this.pos);
    g.position.y += Math.sin(time * 1.3) * 0.07 * (1 - clamp(Math.abs(this.speed) / 30, 0, 1));
    g.position.y -= 0.55;
    g.quaternion
      .setFromAxisAngle(UP, this.yaw)
      .multiply(this.q.setFromAxisAngle(this.d.set(1, 0, 0), this.nose))
      .multiply(this.q.setFromAxisAngle(this.d.set(0, 0, 1), this.bank));
  }
}
