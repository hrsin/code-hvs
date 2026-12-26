import { Euler, Quaternion, Vector3, type PerspectiveCamera } from 'three/webgpu';
import { withinWorld } from '../city/limit';
import type { Walls } from '../city/walls';
/** Height of the picture area of a full-frame camera in millimetres: focal lengths are given as photographers know them. */
const FRAME = 24;
export const fovOf = (mm: number): number => (2 * Math.atan(FRAME / 2 / mm) * 180) / Math.PI;
export const mmOf = (fov: number): number => FRAME / 2 / Math.tan((fov * Math.PI) / 360);
/** A camera in the hand: drag to look, keys to walk through the air, wheel for the lens. It stays outside walls and inside the world. */
export class Loose {
  /** Focal length in millimetres. */
  mm = 35;
  roll = 0;
  private yaw = 0;
  private pitch = 0;
  private vel = new Vector3();
  private pos = new Vector3();
  private walls: Walls | null = null;
  private on = false;
  private stopper = new AbortController();
  private drag: { id: number; x: number; y: number } | null = null;
  private e = new Euler(0, 0, 0, 'YXZ');
  private v = new Vector3();
  private q = new Quaternion();
  private two = 0;
  private fingers = new Map<number, [number, number]>();
  /** Asked at every press: true if something else wants the pointer. */
  block: () => boolean = () => false;
  constructor(
    canvas: HTMLCanvasElement,
    private changed: () => void = () => {},
  ) {
    const o = { signal: this.stopper.signal };
    canvas.addEventListener(
      'pointerdown',
      (e) => {
        if (!this.on || e.button || this.block()) return;
        canvas.setPointerCapture(e.pointerId);
        this.fingers.set(e.pointerId, [e.clientX, e.clientY]);
        this.drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
        this.two = this.way = 0;
      },
      o,
    );
    addEventListener(
      'pointermove',
      (e) => {
        if (!this.on || !this.fingers.has(e.pointerId)) return;
        this.fingers.set(e.pointerId, [e.clientX, e.clientY]);
        // two fingers walk: together forwards, apart backwards is what a map does; here a pinch moves the camera
        if (this.fingers.size === 2) {
          const [a, b] = [...this.fingers.values()] as [[number, number], [number, number]];
          const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
          if (this.two) {
            this.vel.addScaledVector(
              this.v.set(0, 0, -1).applyQuaternion(this.q),
              (d - this.two) * 0.25,
            );
          }
          this.two = d;
          return;
        }
        if (this.drag?.id !== e.pointerId) return;
        const k = fovOf(this.mm) / innerHeight / 57.3;
        this.way += Math.abs(e.clientX - this.drag.x) + Math.abs(e.clientY - this.drag.y);
        this.yaw += (e.clientX - this.drag.x) * k;
        this.pitch = Math.max(-1.55, Math.min(1.55, this.pitch + (e.clientY - this.drag.y) * k));
        this.drag.x = e.clientX;
        this.drag.y = e.clientY;
      },
      o,
    );
    for (const n of ['pointerup', 'pointercancel'] as const) {
      addEventListener(
        n,
        (e) => {
          this.fingers.delete(e.pointerId);
          this.two = 0;
          if (this.drag?.id === e.pointerId) {
            this.drag = null;
            if (this.on && n === 'pointerup' && this.way < 6) {
              this.tapped((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2);
            }
          }
        },
        o,
      );
    }
    addEventListener(
      'wheel',
      (e) => {
        if (!this.on || (e.target as Element).closest('#ui .panel,#edit')) return;
        e.preventDefault();
        this.mm = Math.max(14, Math.min(200, this.mm * Math.exp(-e.deltaY * 0.0012)));
        this.changed();
      },
      { ...o, passive: false },
    );
  }
  onChange(f: () => void): void {
    this.changed = f;
  }
  private tapped: (x: number, y: number) => void = () => {};
  private way = 0;
  /** A press without a drag, at -1 to 1 each way. */
  onTap(f: (x: number, y: number) => void): void {
    this.tapped = f;
  }
  start(cam: PerspectiveCamera, walls: Walls): void {
    this.on = true;
    this.walls = walls;
    this.pos.copy(cam.position);
    this.e.setFromQuaternion(cam.quaternion);
    this.yaw = this.e.y;
    this.pitch = this.e.x;
    this.roll = 0;
    this.vel.set(0, 0, 0);
    this.mm = Math.max(14, Math.min(200, mmOf(cam.fov)));
    this.fingers.clear();
  }
  stop(): void {
    this.on = false;
    this.drag = null;
    this.fingers.clear();
  }
  /** For the editor: goes to a pose. */
  put(pos: Vector3, turn: Quaternion, fov: number): void {
    this.pos.copy(pos);
    this.e.setFromQuaternion(turn);
    this.yaw = this.e.y;
    this.pitch = this.e.x;
    this.roll = 0;
    this.mm = mmOf(fov);
    this.vel.set(0, 0, 0);
  }
  move(cam: PerspectiveCamera, dt: number, held: ReadonlySet<string>): void {
    const k = (a: string, b: string): number => (held.has(a) || held.has(b) ? 1 : 0);
    const fast = held.has('ShiftLeft') || held.has('ShiftRight') ? 5 : 1;
    this.q.setFromEuler(this.e.set(this.pitch, this.yaw, 0));
    this.v
      .set(
        k('KeyD', 'ArrowRight') - k('KeyA', 'ArrowLeft'),
        0,
        k('KeyS', 'ArrowDown') - k('KeyW', 'ArrowUp'),
      )
      .applyQuaternion(this.q);
    this.v.y += k('KeyE', 'Space') - k('KeyQ', '');
    this.vel.lerp(this.v.multiplyScalar(14 * fast), 1 - Math.exp(-dt * 5));
    const L = this.vel.length() * dt;
    const n = Math.max(1, Math.ceil(L / 0.4));
    for (let i = 0; i < n; i++) {
      const was = this.v.copy(this.pos).clone();
      this.pos.addScaledVector(this.vel, dt / n);
      withinWorld(this.pos);
      if (this.walls && !this.walls.free(this.pos, 0.5, this.v.set(0, 0, 0))) {
        this.pos.copy(was);
        this.vel.set(0, 0, 0);
        break;
      }
    }
    cam.position.copy(this.pos);
    cam.quaternion
      .copy(this.q)
      .multiply(this.q.setFromAxisAngle(this.v.set(0, 0, 1), this.roll).clone());
    this.q.setFromEuler(this.e.set(this.pitch, this.yaw, 0));
    const fov = fovOf(this.mm);
    if (Math.abs(cam.fov - fov) > 1e-3 || cam.filmOffset) {
      cam.fov = fov;
      cam.filmOffset = 0;
      cam.updateProjectionMatrix();
    }
  }
  dispose(): void {
    this.stopper.abort();
  }
}
