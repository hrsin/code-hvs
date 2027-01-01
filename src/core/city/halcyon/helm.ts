import { type Aim, bend, Mouse } from './camera/aim';
import { type Stick, still } from './camera/flight';
import { clamp } from './camera/spring';
import { HELD, KEYS } from './play-types';

/** Share of the turn that the mouse gives on its own: the keys add to it. */
const POINT = 0.85;
/** Buttons of a gamepad, as browsers number them. */
const PAD = { a: 0, y: 3, rb: 5, lt: 6, rt: 7, menu: 9, up: 12, down: 13 } as const;

interface Finger {
  x: number;
  y: number;
  x0: number;
  y0: number;
  mouse: boolean;
}

/** Keys, the mouse, held fingers and a gamepad, all as one stick. */
export class Helm {
  readonly held = new Set<string>();
  /** The visitor wants up to be down. */
  flip = false;
  private mouse = new Mouse();
  private stick = still();
  private stop = new AbortController();
  private fingers = new Map<number, Finger>();
  private pressed = new Set<number>();
  constructor(
    canvas: HTMLCanvasElement,
    private to: {
      flying(): boolean;
      /** A press without a drag, in pixels. */
      tap(x: number, y: number): void;
      view(): void;
      leave(): void;
    },
  ) {
    const o = { signal: this.stop.signal };
    addEventListener('keyup', (e) => this.held.delete(e.code), o);
    addEventListener('blur', () => this.drop(), o);
    canvas.addEventListener(
      'pointerdown',
      (e) => {
        if (!to.flying()) return;
        // the mouse steers without a button, and stops where the window ends: it isn't held on to
        const mouse = e.pointerType === 'mouse';
        if (!mouse) canvas.setPointerCapture(e.pointerId);
        const { clientX: x, clientY: y } = e;
        this.fingers.set(e.pointerId, { x, y, x0: x, y0: y, mouse });
      },
      o,
    );
    addEventListener(
      'pointermove',
      (e) => {
        if (e.pointerType === 'mouse') {
          this.mouse.move(e.clientX, e.clientY, to.flying() && e.target === canvas);
        }
        const f = this.fingers.get(e.pointerId);
        if (f) {
          f.x = e.clientX;
          f.y = e.clientY;
        }
      },
      o,
    );
    document.documentElement.addEventListener('pointerleave', () => this.mouse.away(), o);
    for (const k of ['pointerup', 'pointercancel'] as const) {
      addEventListener(
        k,
        (e) => {
          const f = this.fingers.get(e.pointerId);
          this.fingers.delete(e.pointerId);
          if (!f || k !== 'pointerup' || !to.flying()) return;
          if (Math.hypot(f.x - f.x0, f.y - f.y0) < 5) to.tap(f.x, f.y);
        },
        o,
      );
    }
  }
  get aim(): Aim {
    return this.mouse.aim;
  }
  /** Takes a key. True if it is one of the car's or the camera's. */
  key(e: KeyboardEvent): boolean {
    const at = e.target as Element;
    if (at.closest('input:not([type=checkbox])') || !HELD.has(e.code)) return false;
    if (e.code === 'Space') {
      // on a button it presses the button
      if (at.closest('button,a,input,summary,[role=button],[role=slider]')) return false;
      if (this.to.flying() && !e.repeat) this.to.view();
    }
    this.held.add(e.code);
    return true;
  }
  drop(): void {
    this.held.clear();
    this.fingers.clear();
    this.mouse.drop();
  }
  /** `ready`: the car is in the visitor's hands; before that the mouse doesn't count yet. */
  read(dt: number, ready: boolean): Stick {
    const s = Object.assign(this.stick, still());
    if (this.held.has('ShiftLeft') || this.held.has('ShiftRight')) s.boost = true;
    for (const k of this.held) {
      const m = KEYS[k];
      if (m) s[m[0]] += m[1];
    }
    if (ready) {
      const [x, y] = this.mouse.read(dt);
      s.turn += x * POINT;
      s.pitch += y;
    }
    this.touch(s);
    this.pad(s);
    if (this.flip) s.pitch = -s.pitch;
    for (const k of ['go', 'turn', 'pitch', 'lift'] as const) s[k] = clamp(s[k], -1, 1);
    return s;
  }
  /** A finger held flies, drawn aside it steers, and a second one is the boost. */
  private touch(s: Stick): void {
    const on = [...this.fingers.values()].filter((f) => !f.mouse);
    const f = on[0];
    if (!f) return;
    const reach = Math.min(innerWidth, innerHeight) * 0.24;
    s.turn += (f.x - f.x0) / reach;
    s.pitch -= (f.y - f.y0) / reach;
    if (matchMedia('(pointer: coarse)').matches) s.go += 0.3;
    if (on.length > 1) s.boost = true;
  }
  private pad(s: Stick): void {
    for (const g of navigator.getGamepads?.() ?? []) {
      if (!g?.connected) continue;
      const on = (i: number): number => g.buttons[i]?.value ?? 0;
      const [x, y] = bend(g.axes[0] ?? 0, g.axes[1] ?? 0, 0.14);
      s.turn += x;
      s.pitch -= y;
      s.go += on(PAD.rt) - on(PAD.lt);
      s.lift += on(PAD.up) - on(PAD.down);
      if (on(PAD.a) || on(PAD.rb)) s.boost = true;
      this.once(PAD.y, on(PAD.y) > 0.5, () => this.to.view());
      this.once(PAD.menu, on(PAD.menu) > 0.5, () => this.to.leave());
    }
  }
  /** Once for each press, however long it is held. */
  private once(i: number, down: boolean, act: () => void): void {
    if (down && !this.pressed.has(i)) act();
    if (down) this.pressed.add(i);
    else this.pressed.delete(i);
  }
  dispose(): void {
    this.stop.abort();
  }
}
