import { BOOST, Flight, type Stick } from './camera/flight';
import { Loose } from './camera/loose';
import type { Walls } from './city/walls';
import { Beyond } from './beyond';
import { makePose } from './camera/path-types';
import { Quaternion, Vector3 } from 'three/webgpu';
import type { World } from './world';
import type { Scroller } from './camera/scroll';
import type { Timeline } from './camera/timeline';
import { type Mode, type PlayInfo, KEYS, type Lens } from './play-types';

/** How the car joins at each stop: seconds flown back along the way in, so that there is room, then which way it points and how far ahead it rises. */
const LAUNCH: readonly { back: number; yaw?: number; ahead: number; down: number }[] = [
  { back: 0, ahead: 27, down: 6 },
  { back: 0, yaw: 0.12, ahead: 20, down: 5 },
  { back: 1.7, ahead: 15, down: 3.4 },
  { back: 0, yaw: 0.5, ahead: 22, down: 6 },
  { back: 3.4, ahead: 16, down: 3.4 },
];

/** Seconds in which the lens passes from the page's view to the one behind the car. */
const JOIN = 1.5;

const swell = (t: number): number => {
  t = Math.min(1, Math.max(0, t));
  return t * t * t * (t * (6 * t - 15) + 10);
};

/** Leaving the page's own route: flying the car, and walking about with a camera. Both start from what is on screen and give the page back exactly as it was. */
export class Play {
  mode: Mode = 'scroll';
  private flight: Flight | null = null;
  readonly loose: Loose;
  private walls: Walls | null = null;
  readonly beyond: Beyond;
  /** The load the visitor waits for; none once they have called it off, though it may still be stopping. */
  private loading: AbortController | null = null;
  /** The visitor stood at a stop when the loading began. */
  private rested = false;
  private held = new Set<string>();
  private stop = new AbortController();
  private fingers = new Map<number, { x: number; y: number; x0: number; y0: number }>();
  private t = 0;
  private back = 0;
  private leg = 0;
  private under: Mode = 'scroll';
  private away = makePose();
  private pos0 = new Vector3();
  private turn0 = new Quaternion();
  private fov0 = 50;
  private film0 = 0;
  private p = new Vector3();
  private q = new Quaternion();
  private rise = 0;
  /** On the way back to the page. */
  private busy = false;
  private stick: Stick = { go: 0, turn: 0, climb: 0 };
  constructor(
    private w: World,
    private canvas: HTMLCanvasElement,
    private scroll: Scroller,
    private line: Timeline,
    private tell: (i: PlayInfo) => void,
  ) {
    this.loose = new Loose(canvas);
    this.beyond = new Beyond(w);
    this.loose.onChange(() => {
      this.dials.mm = this.loose.mm;
      this.show();
    });
    this.loose.onTap((x, y) => this.sharpAt(x, y));
    const o = { signal: this.stop.signal };
    addEventListener(
      'keydown',
      (e) => {
        if (
          e.ctrlKey ||
          e.metaKey ||
          e.altKey ||
          (e.target as Element).closest(
            'input:not([type=range]):not([type=radio]),textarea,select,dialog',
          )
        ) {
          return;
        }
        if (this.loading && e.code === 'Escape') this.cancel();
        if (this.mode === 'scroll') return;
        if (e.code === 'Escape') {
          this.leave();
          return;
        }
        if (
          (KEYS[e.code] || this.mode === 'photo') &&
          !(e.target as Element).closest('input') &&
          (KEYS[e.code] ?? null)
        ) {
          if (!(e.code === 'Space' && (e.target as Element).closest('button,a'))) {
            this.held.add(e.code);
            e.preventDefault();
          }
        }
      },
      o,
    );
    addEventListener('keyup', (e) => this.held.delete(e.code), o);
    addEventListener(
      'blur',
      () => {
        this.held.clear();
        this.fingers.clear();
      },
      o,
    );
    canvas.addEventListener(
      'pointerdown',
      (e) => {
        if (this.mode !== 'flight') return;
        canvas.setPointerCapture(e.pointerId);
        this.fingers.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY });
      },
      o,
    );
    addEventListener(
      'pointermove',
      (e) => {
        const f = this.fingers.get(e.pointerId);
        if (f) {
          f.x = e.clientX;
          f.y = e.clientY;
        }
      },
      o,
    );
    for (const k of ['pointerup', 'pointercancel'] as const) {
      addEventListener(
        k,
        (e) => {
          const f = this.fingers.get(e.pointerId);
          this.fingers.delete(e.pointerId);
          if (f && k === 'pointerup' && Math.hypot(f.x - f.x0, f.y - f.y0) < 5) {
            this.w.finds.press(
              this.w.cam,
              (f.x / innerWidth) * 2 - 1,
              1 - (f.y / innerHeight) * 2,
              this.w.time,
            );
          }
        },
        o,
      );
    }
  }
  get active(): boolean {
    return this.mode !== 'scroll';
  }
  get car(): Flight | null {
    return this.mode === 'flight' ? this.flight : null;
  }
  /** Everything that leaving the route needs, loaded the first time (beyond.ts). Null if the visitor left meanwhile, or if it failed. */
  private async ready(): Promise<Walls | null> {
    const stop = (this.loading = new AbortController());
    const still = { mode: this.mode, speed: 0 };
    const tell = (loading: number): void => {
      if (!stop.signal.aborted) this.tell({ ...still, loading });
    };
    this.rested = this.scroll.resting;
    tell(0);
    try {
      this.walls = await this.beyond.load(stop.signal, tell);
    } catch (e) {
      if (!stop.signal.aborted) {
        console.error(e);
        this.tell({ ...still, failed: true });
      }
    }
    if (stop.signal.aborted) return null;
    this.loading = null;
    return this.walls;
  }
  /** Stops loading: the visitor has changed their mind. What is finished is kept for the next time. */
  private cancel(): void {
    if (!this.loading) return;
    this.loading.abort(new Error('The visitor left'));
    this.loading = null; // so that asking again counts at once
    this.tell({ mode: this.mode, speed: 0 });
  }
  /** Looks, before every frame on the route, whether the visitor still waits where they asked. */
  waits(covered: boolean): void {
    if (this.loading && (covered || (this.rested && !this.scroll.resting))) this.cancel();
  }
  private hold(): void {
    const { cam } = this.w;
    this.pos0.copy(cam.position);
    this.turn0.copy(cam.quaternion);
    this.fov0 = cam.fov;
    this.film0 = cam.filmOffset;
    this.t = 0;
  }

  /** Takes the car from wherever the visitor stands. */
  async fly(section: number): Promise<void> {
    if (this.busy || this.loading || this.mode !== 'scroll') return;
    const walls = this.walls ?? (await this.ready());
    if (!walls || this.gone) return;
    this.flight ??= new Flight(walls);
    const L = LAUNCH[section]!;
    const { cam, cars } = this.w;
    this.hold();
    this.leg = section - 1;
    this.back = L.back;
    this.scroll.paused = true;
    if (L.back) {
      const f = this.line.flights[this.leg]!;
      f.at(f.duration - L.back, this.away);
    } else {
      this.away.pos.copy(cam.position);
      this.away.turn.copy(cam.quaternion);
    }
    const g = cars[0]!.group;
    this.p.set(0, 0, -1).applyQuaternion(this.away.turn);
    const yaw = L.yaw ?? Math.atan2(-this.p.x, -this.p.z);
    // at the first stop the car already hangs beside the visitor; elsewhere it rises into view from below
    if (section === 0 && g.visible) {
      this.rise = 0;
      this.flight.start(this.p.copy(g.position), yaw);
    } else {
      this.rise = 22;
      this.p.set(-Math.sin(yaw), 0, -Math.cos(yaw)).multiplyScalar(L.ahead).add(this.away.pos);
      this.p.y -= L.down;
      this.flight.start(this.p, yaw);
    }
    this.w.gates.open(true, this.flight.pos);
    this.set('flight');
  }
  async photo(): Promise<void> {
    if (this.busy || this.loading || this.mode === 'photo') return;
    const walls = this.walls ?? (await this.ready());
    if (!walls || this.gone) return;
    this.under = this.mode;
    this.scroll.paused = true;
    this.w.gates.open(false);
    this.loose.start(this.w.cam, walls);
    this.dials = {
      mm: Math.round(this.loose.mm),
      focus: 60,
      blur: 0,
      roll: 0,
      rain: null,
      hold: true,
    };
    this.w.hold = true;
    this.w.post.photograph(true);
    this.w.post.bokeh.value = 0;
    this.set('photo');
    this.sharpAt(0, 0);
  }
  private dials: Lens = { mm: 35, focus: 60, blur: 0, roll: 0, rain: null, hold: true };
  adjust(s: Partial<Lens>): void {
    if (this.mode !== 'photo') return;
    const d = Object.assign(this.dials, s);
    const { post } = this.w;
    this.loose.mm = d.mm;
    this.loose.roll = (d.roll * Math.PI) / 180;
    post.focus.value = d.focus;
    post.bokeh.value = d.blur * 9;
    this.w.hold = d.hold;
    if ('rain' in s) this.w.setRain(d.rain);
    this.show();
  }
  private show(): void {
    if (this.mode === 'photo') this.tell({ mode: 'photo', speed: 0, lens: { ...this.dials } });
  }
  /** Focuses on whatever stands at a place in the picture, -1 to 1 each way. */
  private sharpAt(x: number, y: number): void {
    const { cam } = this.w;
    const far = this.p
      .set(x, y, 0.5)
      .unproject(cam)
      .sub(cam.position)
      .normalize()
      .multiplyScalar(900)
      .add(cam.position);
    const d = Math.min(this.w.thingAt(x, y), this.walls!.reach(cam.position, far, 0.05) * 900);
    this.adjust({ focus: Math.max(1, Math.min(900, d)) });
  }
  private develop(): void {
    this.loose.stop();
    this.w.hold = false;
    this.w.setRain(null);
    this.w.post.photograph(false);
  }
  /** Back to where the visitor was. From a photograph taken in flight that is the car. */
  leave(section = -1): void {
    this.cancel();
    if (this.mode === 'scroll' || this.busy) return;
    if (this.mode === 'photo' && this.under === 'flight' && section < 0) {
      this.develop();
      this.hold();
      this.back = 0;
      this.w.gates.open(true);
      this.set('flight');
      return;
    }
    this.busy = true;
    this.fingers.clear();
    this.held.clear();
    this.scroll.resume(section, () => {
      this.busy = false;
      if (this.mode === 'photo') this.develop();
      this.w.gates.open(false);
      this.set('scroll', section);
    });
  }
  private set(m: Mode, stop = -1): void {
    this.mode = m;
    if (m !== 'flight') this.w.edge.hide();
    this.held.clear();
    this.canvas.style.touchAction = m === 'scroll' ? 'pan-y' : 'none';
    this.canvas.style.cursor = '';
    this.tell({
      mode: m,
      speed: 0,
      ...(m === 'photo' ? { lens: { ...this.dials } } : {}),
      ...(stop >= 0 ? { stop } : {}),
    });
  }

  /** Keys, a dragged pointer, held fingers and a gamepad, all as one stick. */
  private read(): Stick {
    const s = this.stick;
    s.go = s.turn = s.climb = 0;
    for (const k of this.held) {
      const m = KEYS[k];
      if (m) s[m[0]] += m[1];
    }
    const reach = Math.min(innerWidth, innerHeight) * 0.24;
    const F = [...this.fingers.values()];
    const f = F[0];
    if (f) {
      s.turn += (f.x - f.x0) / reach;
      s.climb -= (f.y - f.y0) / reach;
      if (matchMedia('(pointer: coarse)').matches) s.go += F.length > 1 ? 1 : 0.3;
    }
    for (const g of navigator.getGamepads?.() ?? []) {
      if (!g?.connected) continue;
      const dead = (v = 0): number => (Math.abs(v) < 0.14 ? 0 : v);
      s.turn += dead(g.axes[0]);
      s.climb -= dead(g.axes[1]);
      s.go += (g.buttons[7]?.value ?? 0) - (g.buttons[6]?.value ?? 0);
      s.climb += (g.buttons[0]?.value ?? 0) - (g.buttons[1]?.value ?? 0);
      if (g.buttons[9]?.pressed) this.leave();
    }
    s.go = Math.max(-1, Math.min(1, s.go));
    s.turn = Math.max(-1, Math.min(1, s.turn));
    s.climb = Math.max(-1, Math.min(1, s.climb));
    return s;
  }
  /** Moves the camera, in place of the route. */
  place(time: number, dt: number): void {
    const { cam, cars } = this.w;
    if (this.mode === 'photo') {
      this.loose.move(cam, dt, this.held);
      return;
    }
    const f = this.flight!;
    this.t += dt;
    f.step(dt, this.t < 0.35 ? { go: 0, turn: 0, climb: 0 } : this.read());
    f.dress(cars[0]!.group, time);
    cars[0]!.thrust.value = Math.max(0, f.speed) / BOOST;
    f.follow(cam, dt);
    if (this.rise > 0.01) {
      if (this.t > this.back * 0.55) this.rise *= Math.exp(-dt * 3.4);
      cars[0]!.group.position.y -= this.rise;
    }
    // from the page's view to the car's: first back along the way in, then across
    const whole = this.back * 0.55 + JOIN;
    if (this.t < whole) {
      const u = swell(Math.min(1, (this.t - this.back * 0.42) / JOIN));
      const k = this.back ? swell(this.t / (this.back * 0.9)) : 0;
      const to = this.p.copy(cam.position);
      const at = this.away;
      if (this.back) {
        const path = this.line.flights[this.leg]!;
        path.at(path.duration - this.back * k, at);
      } else {
        at.pos.copy(this.pos0);
        at.turn.copy(this.turn0);
      }
      cam.position.lerpVectors(at.pos, to, u);
      this.q.copy(cam.quaternion);
      cam.quaternion.copy(at.turn).slerp(this.q, u);
      const near = Math.max(0, 1 - this.t / 0.5);
      if (this.back && near) {
        cam.position.lerp(this.pos0, near * near);
        cam.quaternion.slerp(this.turn0, near * near);
      }
      cam.fov += (this.fov0 - cam.fov) * (1 - u);
      cam.filmOffset = this.film0 * (1 - u);
      cam.updateProjectionMatrix();
    }
    const gate = this.w.gates.entered(f.pos);
    if (gate >= 0 && !this.busy) this.leave(gate);
    this.tell({
      mode: 'flight',
      speed: f.speed,
      backing: f.backing,
      limit: this.w.edge.watch(f.pos, f.yaw),
    });
  }
  private gone = false;
  dispose(): void {
    this.gone = true;
    this.cancel();
    this.stop.abort();
    this.loose.dispose();
  }
}
