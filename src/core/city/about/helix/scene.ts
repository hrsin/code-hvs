// Everything that moves: the helix's turning and stretching, the skills sliding along it, the light, and the physics
// of each grain. Knows nothing about React or the DOM. All speeds are per second, so it looks the same at 60 and 120 Hz.

import { END, onStrand, RADIUS, type Helix } from './strands';

export const CAMERA = 5; // distance from the axis
const TILT = 0.14; // the camera looks slightly down
const ROLL = -0.07; // and the helix leans
export const COS_TILT = Math.cos(TILT);
export const SIN_TILT = Math.sin(TILT);
export const COS_ROLL = Math.cos(ROLL);
export const SIN_ROLL = Math.sin(ROLL);

const IDLE = 0.42; // radians per second
const IN_VIEW = 2.9; // height that fits the box
const SPREAD = 1.06; // skills sit between this and minus this
const PULL = 42; // the spring that brings a grain home
const DRAG = 5.2;
const WAVE_SPEED = 3.4;
const CLICK_PX = 6;

const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));

/** A skill on its strand. */
export interface Bead {
  category: number;
  strand: number;
  /** Height on the strand, and where it is sliding to. */
  y: number;
  goal: number;
  /** 0 when cleared away, 1 when there. */
  shown: number;
  wanted: number;
  /** Height from the bottom at which the pulse changes it. */
  waiting: number;
}

export class Scene {
  readonly helix: Helix;
  readonly beads: Bead[];
  /** Each grain's distance from home. */
  readonly moved: Float32Array;
  private readonly speed: Float32Array;

  /** Reduced motion: the helix holds still and grains stay put. */
  calm = false;
  /** The category shown, or -1 for all of them. */
  category = -1;
  /** The skill being pointed at, or -1. The helix slows down for it. */
  skill = -1;

  time = 0;
  spin = 0.4;
  /** Extra turn per unit of height: the top trails behind a fast spin. */
  twist = 0;
  stretch = 1;
  /** How far the lime pulse has risen from the bottom. */
  wave = 99;
  /** 0 for all skills, 1 for one category. */
  chosen = 0;
  /** The helix's middle in CSS pixels, pixels per unit, the height looked at, and how far apart the strands are. */
  view = { x: 0, y: 0, scale: 200, height: 0, wide: 1 };
  light = { x: 0.6, y: 0.6, power: 0.6 };

  private spinSpeed = IDLE;
  private stretchSpeed = 0;
  private sinceBurst = 9;
  private pointer: { x: number; y: number; vx: number; vy: number } | null = null;
  private drag: {
    x: number;
    y: number;
    startY: number;
    stretch: number;
    moved: number;
    speed: number;
  } | null = null;

  /** `categories` has the category of every skill, in order. */
  constructor(helix: Helix, categories: number[]) {
    this.helix = helix;
    this.moved = new Float32Array(helix.count * 3);
    this.speed = new Float32Array(helix.count * 3);
    this.beads = categories.map((category, i) => ({
      category,
      strand: i % 2,
      y: 0,
      goal: 0,
      shown: 1,
      wanted: 1,
      waiting: 0,
    }));
    this.spread();
    for (const bead of this.beads) bead.y = bead.goal;
    this.placeBeads();
  }

  /** Start in pieces and come together. */
  scatter() {
    const { info, count } = this.helix;
    for (let i = 0; i < count; i++) {
      if (info[i * 4] === -2) continue;
      for (let k = 0; k < 3; k++) this.moved[i * 3 + k] = (Math.random() - 0.5) * 2;
    }
    this.sinceBurst = 0.3;
  }

  /** Fit the helix and its names into a box. `ems` is the width of the widest name in ems. */
  resize(width: number, height: number, ems: number) {
    const narrow = 0.58;
    // as tall as the box, unless that makes it too wide
    const scale = Math.min(height / IN_VIEW, (width * 0.4) / (RADIUS * narrow));
    const nameSize = clamp(scale * 0.074, 11, 17);
    const room = (width / 2 - ems * nameSize - 24) / (RADIUS * scale);
    this.view = { x: width / 2, y: height / 2, scale, height: 0, wide: clamp(room, narrow, 1.15) };
    return {
      view: this.view,
      nameSize,
      spacing: (SPREAD * 2 * scale) / Math.max(1, this.beads.length - 1),
    };
  }

  show(category: number) {
    if (category === this.category) return;
    this.category = category;
    this.skill = -1;
    this.wave = this.calm ? 99 : 0;
    this.spread();
  }

  /** Give the skills that stay even places along the strands. */
  private spread() {
    const staying = this.beads.filter((b) => this.category < 0 || b.category === this.category);
    const half = Math.min(SPREAD, 0.16 * (staying.length - 1));
    for (const bead of this.beads) {
      bead.wanted = 0;
      bead.waiting = bead.y + END;
    }
    staying.forEach((bead, i) => {
      bead.goal = staying.length > 1 ? half - (i / (staying.length - 1)) * half * 2 : 0;
      bead.wanted = 1;
      if (bead.shown < 0.01) bead.y = bead.goal;
      bead.waiting = bead.y + END;
    });
  }

  nudge(spin: number, stretch: number) {
    if (this.calm) this.spin += spin * 0.15;
    else {
      this.spinSpeed += spin;
      this.stretchSpeed += stretch;
    }
  }

  pointerMove(x: number, y: number, seconds: number) {
    const s = Math.max(seconds, 0.004);
    const p = this.pointer;
    this.pointer = {
      x,
      y,
      vx: p ? clamp((x - p.x) / s, -2500, 2500) : 0,
      vy: p ? clamp((y - p.y) / s, -2500, 2500) : 0,
    };
    const d = this.drag;
    if (!d) return;
    const turn = (x - d.x) / (this.view.scale * RADIUS * this.view.wide);
    d.moved += Math.hypot(x - d.x, y - d.y);
    d.speed += (-turn / s - d.speed) * 0.35;
    d.x = x;
    d.y = y;
    this.spin -= turn; // the near side follows the pointer
    if (d.moved > CLICK_PX && !this.calm) {
      // pulling up stretches it, and gets harder the further it goes
      this.stretch = clamp(d.stretch + 0.5 * Math.tanh((d.startY - y) / 320), 0.6, 1.5);
    }
  }

  pointerLeave() {
    this.pointer = null;
  }

  pointerDown(x: number, y: number) {
    this.drag = { x, y, startY: y, stretch: this.stretch, moved: 0, speed: 0 };
    this.spinSpeed = 0;
  }

  /** True if it was a click, not a drag. */
  pointerUp() {
    const d = this.drag;
    this.drag = null;
    if (!d) return false;
    if (d.moved <= CLICK_PX) return true;
    if (!this.calm) this.spinSpeed = clamp(d.speed, -8, 8);
    return false;
  }

  /** Throw every grain away from a place on the screen. */
  burst(x: number, y: number) {
    if (this.calm) return;
    const ray = this.rayAt(x, y);
    // where the ray passes the axis
    const t = -(ray.ox * ray.dx + ray.oz * ray.dz) / (ray.dx * ray.dx + ray.dz * ray.dz || 1);
    const cx = ray.ox + ray.dx * t;
    const cy = ray.oy + ray.dy * t;
    const cz = ray.oz + ray.dz * t;
    const { home, info, count } = this.helix;
    const { moved, speed } = this;
    for (let i = 0, h = 0, k = 0; i < count; i++, h += 4, k += 3) {
      if (info[h] === -2) continue; // dust is never pulled back
      const x = home[h] + moved[k] - cx;
      const y = home[h + 1] + moved[k + 1] - cy;
      const z = home[h + 2] + moved[k + 2] - cz;
      const distance = Math.hypot(x, y, z) + 0.001;
      const push = (1.2 + Math.random() * 3) / (0.5 + distance) / distance;
      speed[k] += x * push + (Math.random() - 0.5) * 1.6;
      speed[k + 1] += y * push + (Math.random() - 0.5) * 1.6;
      speed[k + 2] += z * push + (Math.random() - 0.5) * 1.6;
    }
    this.sinceBurst = 0;
  }

  /** From the helix to the screen. The vertex shader does the same. `z` grows towards the viewer. */
  project(x: number, y: number, z: number) {
    const turn = this.spin + this.twist * y;
    const c = Math.cos(turn);
    const s = Math.sin(turn);
    const wide = this.stretch ** -0.35 * this.view.wide;
    const rx = (x * c - z * s) * wide;
    const rz = (x * s + z * c) * wide;
    const ry = y * this.stretch - this.view.height;
    const ty = ry * COS_TILT - rz * SIN_TILT;
    const vz = ry * SIN_TILT + rz * COS_TILT;
    const vx = rx * COS_ROLL - ty * SIN_ROLL;
    const vy = rx * SIN_ROLL + ty * COS_ROLL;
    const scale = (this.view.scale * CAMERA) / (CAMERA - vz);
    return { x: this.view.x + vx * scale, y: this.view.y - vy * scale, z: vz };
  }

  /** Where a skill is on the screen. */
  beadAt(i: number) {
    return this.project(...onStrand(this.beads[i].strand, this.beads[i].y));
  }

  step(dt: number) {
    this.time += dt;
    this.sinceBurst += dt;
    this.wave += dt * WAVE_SPEED;
    this.turn(dt);
    this.slide(dt);
    this.follow(dt);
    if (!this.calm) this.moveGrains(dt);
    const p = this.pointer;
    if (p) {
      p.vx *= Math.exp(-dt * 14);
      p.vy *= Math.exp(-dt * 14);
    }
  }

  private turn(dt: number) {
    const before = this.spin;
    if (this.drag) this.drag.speed *= Math.exp(-dt * 6);
    else {
      // it always turns, except while a skill is pointed at
      const idle = this.calm || this.skill >= 0 ? 0 : IDLE;
      this.spinSpeed +=
        (idle - this.spinSpeed) * (1 - Math.exp(-dt * (this.skill >= 0 ? 14 : 1.6)));
      if (!this.calm) this.spin += this.spinSpeed * dt;
      this.stretchSpeed += ((1 - this.stretch) * 120 - this.stretchSpeed * 6.5) * dt;
      this.stretch = clamp(this.stretch + this.stretchSpeed * dt, 0.6, 1.5);
    }
    const speed = (this.spin - before) / dt;
    const trail = this.calm || Math.abs(speed) < 1 ? 0 : clamp(-speed * 0.05, -0.3, 0.3);
    this.twist += (trail - this.twist) * (1 - Math.exp(-dt * 5));
  }

  /** Clear skills away, bring others in, and slide them to their places. */
  private slide(dt: number) {
    const ease = (rate: number) => (this.calm ? 1 : 1 - Math.exp(-dt * rate));
    this.chosen += ((this.category >= 0 ? 1 : 0) - this.chosen) * ease(4);
    for (const bead of this.beads) {
      if (this.wave < bead.waiting) continue;
      bead.shown += (bead.wanted - bead.shown) * ease(bead.wanted ? 4 : 9);
      if (bead.wanted) bead.y += (bead.goal - bead.y) * ease(3);
    }
    this.placeBeads();
  }

  private placeBeads() {
    const { home, info, beadsFrom, beadShape, grainsPerBead } = this.helix;
    const { wide } = this.view;
    this.beads.forEach((bead, b) => {
      const [x, y, z] = onStrand(bead.strand, bead.y);
      const size = bead.shown < 0.02 ? 0 : bead.shown;
      for (let i = 0; i < grainsPerBead; i++) {
        const from = (b * grainsPerBead + i) * 4;
        const to = beadsFrom * 4 + from;
        // undo the widening, so beads stay round
        home[to] = x + beadShape[from] / wide;
        home[to + 1] = y + beadShape[from + 1];
        home[to + 2] = z + beadShape[from + 2] / wide;
        home[to + 3] = beadShape[from + 3] * size;
        info[to + 2] = y + END;
      }
    });
  }

  /** The light follows the cursor, or wanders when there is none. */
  private follow(dt: number) {
    const p = this.pointer;
    const l = this.light;
    const x = p ? (p.x - this.view.x) / this.view.scale : Math.sin(this.time * 0.4) * 0.6;
    const y = p ? (this.view.y - p.y) / this.view.scale : Math.sin(this.time * 0.31) * 0.7;
    const ease = 1 - Math.exp(-dt * (p ? 12 : 2));
    l.x += (x - l.x) * ease;
    l.y += (y - l.y) * ease;
    l.power += ((p ? 1 : 0.7) - l.power) * (1 - Math.exp(-dt * 4));
  }

  /** The line of sight through a place on the screen, in the helix's own space. The small twist is left out. */
  private rayAt(x: number, y: number) {
    const c = Math.cos(this.spin);
    const s = Math.sin(this.spin);
    const wide = this.stretch ** -0.35 * this.view.wide;
    const back = (sx: number, sy: number, vz: number, height: number) => {
      const vx = sx * COS_ROLL + sy * SIN_ROLL;
      const vy = -sx * SIN_ROLL + sy * COS_ROLL;
      const ry = vy * COS_TILT + vz * SIN_TILT + height;
      const rz = -vy * SIN_TILT + vz * COS_TILT;
      return [(vx * c + rz * s) / wide, ry / this.stretch, (-vx * s + rz * c) / wide];
    };
    const [ox, oy, oz] = back(0, 0, CAMERA, this.view.height);
    const [dx, dy, dz] = back(
      (x - this.view.x) / this.view.scale,
      (this.view.y - y) / this.view.scale,
      -CAMERA,
      0,
    );
    const d = Math.hypot(dx, dy, dz);
    return { ox, oy, oz, dx: dx / d, dy: dy / d, dz: dz / d };
  }

  private moveGrains(dt: number) {
    const { home, face, info, count } = this.helix;
    const { moved, speed, pointer } = this;
    // after a burst the grains drift for a moment before the pull returns
    const settle = clamp((this.sinceBurst - 0.15) / 1.3, 0, 1);
    const pull = PULL * settle * settle * dt;
    const keep = Math.exp(-dt * (1.2 + (DRAG - 1.2) * settle));

    const reach = clamp(64 / this.view.scale, 0.12, 0.34);
    const reach2 = reach * reach;
    const ray = pointer
      ? this.rayAt(pointer.x, pointer.y)
      : { ox: 0, oy: 0, oz: 0, dx: 0, dy: 0, dz: 1 };
    const { ox, oy, oz, dx, dy, dz } = ray;
    let dragX = 0;
    let dragY = 0;
    let dragZ = 0;
    if (pointer) {
      const across = (pointer.vx / this.view.scale) * 9 * dt;
      dragX = across * Math.cos(this.spin);
      dragZ = -across * Math.sin(this.spin);
      dragY = (-pointer.vy / this.view.scale) * 9 * dt;
    }
    // gentler while reading a skill, so its strand stays whole
    const force = this.skill >= 0 ? 0.25 : 1;
    const push = 10 * dt * force;
    const swirl = 8 * dt * force;

    const front = this.wave;
    const behind = front - WAVE_SPEED * dt;
    const waving = behind < END * 2;

    for (let i = 0, h = 0, k = 0; i < count; i++, h += 4, k += 3) {
      if (info[h] === -2) continue;
      let mx = moved[k];
      let my = moved[k + 1];
      let mz = moved[k + 2];
      let sx = speed[k];
      let sy = speed[k + 1];
      let sz = speed[k + 2];
      let touched = false;

      if (pointer) {
        const wx = home[h] + mx - ox;
        const wy = home[h + 1] + my - oy;
        const wz = home[h + 2] + mz - oz;
        const t = wx * dx + wy * dy + wz * dz;
        const px = wx - dx * t;
        const py = wy - dy * t;
        const pz = wz - dz * t;
        const d2 = px * px + py * py + pz * pz;
        if (d2 < reach2) {
          touched = true;
          const d = Math.sqrt(d2) + 1e-4;
          const near = 1 - d / reach;
          const out = (push * near) / d;
          const round = (swirl * near) / d;
          const grip = near * (0.4 + (info[h + 3] % 1) * 1.2) * force; // each grain holds on differently
          sx += px * out + (dy * pz - dz * py) * round + dragX * grip;
          sy += py * out + (dz * px - dx * pz) * round + dragY * grip;
          sz += pz * out + (dx * py - dy * px) * round + dragZ * grip;
        }
      }
      if (waving) {
        const path = info[h + 2];
        if (path > behind && path <= front) {
          touched = true;
          const kick = 0.1 + (info[h + 3] % 1) ** 4 * 2;
          sx += face[h] * kick;
          sy += face[h + 1] * kick + 0.15;
          sz += face[h + 2] * kick;
        }
      }
      if (!touched && mx * mx + my * my + mz * mz + (sx * sx + sy * sy + sz * sz) * 0.02 < 1e-7) {
        if (mx !== 0)
          moved[k] = moved[k + 1] = moved[k + 2] = speed[k] = speed[k + 1] = speed[k + 2] = 0;
        continue;
      }
      sx = (sx - mx * pull) * keep;
      sy = (sy - my * pull) * keep;
      sz = (sz - mz * pull) * keep;
      mx += sx * dt;
      my += sy * dt;
      mz += sz * dt;
      moved[k] = mx;
      moved[k + 1] = my;
      moved[k + 2] = mz;
      speed[k] = sx;
      speed[k + 1] = sy;
      speed[k + 2] = sz;
    }
  }
}
