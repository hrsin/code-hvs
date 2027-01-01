import { Quaternion, Vector3, type PerspectiveCamera } from 'three/webgpu';
import type { Pose } from './path-types';
import type { Spot } from './timeline';
/** How far the hand may wander at each stop, in metres, and how far the camera glides on towards its subject. */
const WANDER = [0.5, 0.35, 0.03, 0.35, 0.02];
const GLIDE = [3, 3, 0.3, 2, 0.4];
/** Share of a tall screen's half height that the picture is raised by, to clear the text below. Less at Projects, whose panels would slide under the buttons at the top, and hardly any at Experience, where the word over the roles has to stay below them and the text is only a strip. */
const RAISE = [0.3, 0.04, 0.23, 0.3, 0.3];
/** Metres a tall screen stands further back: at Skills, so that the whole tree is in its narrow picture. At Experience it stands nearer, so that the one role in the middle can be read. */
const PULL: Readonly<Record<number, number>> = { 1: -17, 3: 60 };
/** How much of that applies: it comes in over the end of the flight there, and goes in the first part of the one after. */
export function pulled(p: Pick<Spot, 'section' | 'flight'>): number {
  if (!PULL[p.section]) return 0;
  if (!p.flight) return 1;
  const t = Math.min(1, p.flight > 0.5 ? (p.flight - 0.5) / 0.5 : Math.max(0, 1 - p.flight / 0.2));
  return t * t * (3 - 2 * t);
}
/** Puts a pose on the real camera and adds what makes it feel held: a glide that carries on after landing, drift, and pointer parallax. */
export class Rig {
  private px = 0;
  private py = 0;
  private wantX = 0;
  private wantY = 0;
  private q = new Quaternion();
  private e = new Vector3();
  private glide = 0;
  private rate = 0;
  private room = WANDER[0]!;
  private raise = RAISE[0]!;
  calm = false;
  /** Metres it stands behind its place, along its gaze: the page's opening comes forward through them. */
  back = 0;
  pointer(x: number, y: number): void {
    this.wantX = x;
    this.wantY = y;
  }
  /** How far the camera has followed the pointer sideways, from -1 to 1. What stands before the picture may go a little the other way. */
  get lean(): number {
    return this.calm ? 0 : Math.max(-1, Math.min(1, this.px));
  }
  apply(
    cam: PerspectiveCamera,
    p: Pose & Pick<Spot, 'section' | 'flight' | 'within'>,
    time: number,
    dt: number,
  ): void {
    const live = this.calm ? 0 : 1;
    const k = 1 - Math.exp(-dt * 3);
    this.px += (this.wantX - this.px) * k;
    this.py += (this.wantY - this.py) * k;
    this.room += (WANDER[p.section]! - this.room) * (1 - Math.exp(-dt * 1.2));
    this.raise += (RAISE[p.section]! - this.raise) * (1 - Math.exp(-dt * 1.2));
    // a weighted follower: it starts from rest and slows to rest, so landing, drifting and leaving are one motion
    const goal = p.flight ? 0 : GLIDE[p.section]! * (0.35 + p.within * 0.65) * live;
    const w = p.flight ? 1.9 : 0.85;
    if (dt > 0) {
      const acc = w * w * (goal - this.glide) - 2 * w * this.rate;
      this.rate += acc * dt;
      this.glide += this.rate * dt;
    }
    const wander = this.room * live;
    const n = (a: number, b: number) =>
      Math.sin(time * a + b) * 0.6 + Math.sin(time * a * 2.3 + b * 1.7) * 0.4;
    this.e
      .set(
        n(0.41, 1) * wander * 0.35 + this.px * wander,
        n(0.33, 4) * wander * 0.3 - this.py * wander * 0.6,
        -this.glide,
      )
      .applyQuaternion(p.turn);
    cam.position.copy(p.pos).add(this.e);
    cam.quaternion
      .copy(p.turn)
      .multiply(
        this.q
          .set(
            (n(0.37, 2) * 0.0011 - this.py * 0.007) * live,
            (n(0.29, 5) * 0.0013 - this.px * 0.011) * live,
            n(0.23, 3) * 0.0008 * live,
            1,
          )
          .normalize(),
      );
    // tall screens widen the lens and leave the lower part of the picture to the text
    const tall = Math.max(0, Math.min(1, (1.15 - cam.aspect) / 0.6));
    /* a squarer screen than the shots were framed for keeps their width and shows more above and below */ const full =
      (Math.atan(
        Math.tan((p.fov * Math.PI) / 360) * Math.min(1.36, Math.max(1, 1.6 / cam.aspect)),
      ) *
        360) /
      Math.PI;
    const fov = Math.min(75, full + (Math.max(p.fov * 1.42, 58) - full) * tall);
    const half = Math.tan((fov * Math.PI) / 360);
    if (tall) {
      cam.quaternion.multiply(
        this.q.setFromAxisAngle(this.e.set(1, 0, 0), -Math.atan(half * this.raise) * tall),
      );
    }
    const back = this.back + (PULL[p.section] ?? 0) * pulled(p) * tall;
    if (back) cam.translateZ(back);
    // `shift` slides the picture sideways without turning the camera, so towers stay upright
    const film = -p.shift * (1 - tall) * cam.aspect * 2 * half * cam.getFilmWidth();
    if (Math.abs(cam.fov - fov) > 1e-4 || Math.abs(cam.filmOffset - film) > 1e-4) {
      cam.fov = fov;
      cam.filmOffset = film;
      cam.updateProjectionMatrix();
    }
  }
  /** Forgets any motion in progress, for a cut to another place. */
  cut(section: number): void {
    this.glide = this.rate = 0;
    this.room = WANDER[section]!;
    this.raise = RAISE[section]!;
  }
}
