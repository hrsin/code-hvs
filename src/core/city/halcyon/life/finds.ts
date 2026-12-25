import { Group, Raycaster, Vector2, type PerspectiveCamera, type Vector3 } from 'three/webgpu';
import type { Picker } from '../engine/picker';
import type { Rng } from '../engine/rng';
import { U } from '../engine/air';
import { Drones } from './drones';
import { Sensors, SPOTS } from './sensors';
import type { Neon } from './signs';
import { Sparks } from './sparks';
/** Small things for whoever looks closely: five hidden sensors, the show they earn, and signs that do not like to be touched. None of it is needed to read the page. */
export class Finds {
  readonly group = new Group();
  private sensors = new Sensors();
  private drones: Drones;
  private sparks: Sparks;
  private ray = new Raycaster();
  private at = new Vector2();
  private owed = false;
  /** Told how many are found, which one, and how many there are. */
  onFind: (count: number, which: number, all: number) => void = () => {};
  constructor(
    rng: Rng,
    initials: string,
    private signs: readonly Neon[],
    private picker: Picker,
  ) {
    this.drones = new Drones(rng, initials);
    this.sparks = new Sparks(rng);
    this.group.add(this.sensors.mesh, this.sensors.halo, this.drones.sprite, this.sparks.sprite);
  }
  /** The ones found on earlier visits. */
  recall(list: readonly number[]): void {
    list.forEach((i) => this.sensors.mark(i));
  }
  get found(): number[] {
    return SPOTS.flatMap((_, i) => (this.sensors.has(i) ? [i] : []));
  }
  /** What a press at this place in the picture would hit. */
  under(cam: PerspectiveCamera, x: number, y: number): { sensor: number } | { sign: Neon } | null {
    this.ray.setFromCamera(this.at.set(x, y), cam);
    const { origin: o, direction: d } = this.ray.ray;
    const s = this.sensors.under(cam, d);
    if (s && !this.picker.blocked(o, d, s.far, /deck|black tower|bridge|Herald/)) {
      return { sensor: s.i };
    }
    let best: Neon | null = null;
    let near = 650;
    for (const n of this.signs) {
      const c = Math.cos(n.turn);
      const q = Math.sin(n.turn);
      const px = o.x - n.x;
      const pz = o.z - n.z;
      const ox = px * c - pz * q;
      const oz = px * q + pz * c;
      const dx = d.x * c - d.z * q;
      const dz = d.x * q + d.z * c;
      let t0 = 0;
      let t1 = near;
      for (const [a, b, h] of [
        [ox, dx, n.w / 2 + 0.5],
        [oz, dz, 0.9],
        [o.y - n.y, d.y, n.h / 2 + 0.5],
      ] as const) {
        if (Math.abs(b) < 1e-9) {
          if (Math.abs(a) > h) t1 = -1;
          continue;
        }
        const e = (-h - a) / b;
        const f = (h - a) / b;
        t0 = Math.max(t0, Math.min(e, f));
        t1 = Math.min(t1, Math.max(e, f));
      }
      if (t0 < t1 && !this.picker.blocked(o, d, t0 - 3, /$^/)) {
        near = t0;
        best = n;
      }
    }
    return best ? { sign: best } : null;
  }
  press(cam: PerspectiveCamera, x: number, y: number, time: number): boolean {
    const u = this.under(cam, x, y);
    if (!u) return false;
    if ('sensor' in u) this.find(u.sensor);
    else {
      const n = u.sign;
      (U.struck.value as Vector2).set(n.id, time);
      this.sparks.strike(n.x, n.y, n.z, n.w * Math.abs(Math.cos(n.turn)) + 0.6, n.h, time);
    }
    return true;
  }
  private find(i: number): void {
    const old = this.sensors.has(i);
    this.sensors.mark(i);
    const n = this.sensors.count;
    if (n === SPOTS.length) this.owed = true;
    if (!old || n === SPOTS.length) this.onFind(n, i, SPOTS.length);
  }
  /** `car` while flying. The show waits until there is open sky to give it in. */
  update(cam: PerspectiveCamera, time: number, car: Vector3 | null, sky: boolean): void {
    if (car) {
      const i = this.sensors.near(car);
      if (i >= 0 && !this.sensors.has(i)) this.find(i);
    }
    if (this.owed && sky && !this.drones.on) {
      this.owed = false;
      this.drones.start(cam, time);
    }
    this.drones.update(time);
    this.sparks.update(time);
  }
  /** For one hidden frame, so that nothing has to be built when it is needed. */
  warm(on: boolean): void {
    this.drones.sprite.visible = this.sparks.sprite.visible = on;
  }
  dispose(): void {
    this.sensors.dispose();
    this.drones.dispose();
    this.sparks.dispose();
    this.group.removeFromParent();
  }
}
