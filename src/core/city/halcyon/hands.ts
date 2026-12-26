import type { Mesh } from 'three/webgpu';
import type { SectionId } from './sections';
import type { Rig } from './camera/rig';
import type { Hover } from './engine/picker';
import type { World } from './world';
interface Reach {
  /** The stop where the visitor stands, or null on the way. */
  here(): SectionId | null;
  go(id: SectionId): void;
  open(project: string): void;
  /** A skill was clicked: its category. */
  skill(i: number): void;
  hover(h: Hover | null): void;
}
/** Share of the picture's width that turns the workshop's arc by one panel. */
const PANEL = 0.2;
/** Everything the pointer and the arrow keys do in the scene: look about, point at landmarks, fly to them, and turn the arc of projects. */
export class Hands {
  private stop = new AbortController();
  private down: { x: number; y: number; t: number; id: number } | null = null;
  private dragging = false;
  private shown = false;
  private over: Mesh | null = null;
  private fresh = false;
  constructor(
    private canvas: HTMLCanvasElement,
    private w: World,
    rig: Rig,
    private to: Reach,
  ) {
    const o = { signal: this.stop.signal };
    const spot = (e: PointerEvent): [number, number] => [
      (e.clientX / innerWidth) * 2 - 1,
      1 - (e.clientY / innerHeight) * 2,
    ];
    canvas.style.touchAction = 'pan-y';
    addEventListener(
      'pointermove',
      (e) => {
        const [x, y] = spot(e);
        if (e.pointerType !== 'touch') rig.pointer(x, -y);
        if (this.down && to.here() === 'projects') {
          const dx = e.clientX - this.down.x;
          const dy = e.clientY - this.down.y;
          if (!this.dragging && Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy)) {
            this.dragging = true;
            canvas.setPointerCapture(this.down.id);
          }
          if (this.dragging) {
            const now = e.timeStamp;
            this.panels.drag(dx / (innerWidth * PANEL), (now - this.down.t) / 1000);
            this.down = { x: e.clientX, y: e.clientY, t: now, id: this.down.id };
          }
          return;
        }
        // over a card or a button the scene is not being pointed at
        if (e.target === canvas) {
          w.picker.point(x, y);
          this.last = [x, y];
          this.fresh = true;
        } else this.leave();
      },
      { ...o, passive: true },
    );
    canvas.addEventListener(
      'pointerdown',
      (e) => {
        if (e.isPrimary && !e.button) {
          this.down = { x: e.clientX, y: e.clientY, t: e.timeStamp, id: e.pointerId };
        }
      },
      o,
    );
    addEventListener(
      'pointerup',
      (e) => {
        const d = this.down;
        const was = this.dragging;
        this.down = null;
        this.dragging = false;
        this.panels.drop();
        if (d && !was && e.target === canvas && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 8) {
          this.press(...spot(e));
        }
      },
      o,
    );
    addEventListener(
      'pointercancel',
      () => {
        this.down = null;
        this.dragging = false;
        this.panels.drop();
      },
      o,
    );
    document.documentElement.addEventListener('pointerleave', () => this.leave(), o);
    addEventListener(
      'keydown',
      (e) => {
        if (
          e.altKey ||
          e.ctrlKey ||
          e.metaKey ||
          to.here() !== 'projects' ||
          (e.target as Element).closest('input,textarea,dialog,[role=dialog],[role=radiogroup]')
        ) {
          return;
        }
        const by = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
        if (by) {
          this.panels.step(by);
          e.preventDefault();
        }
      },
      o,
    );
  }
  private get panels() {
    return this.w.marksOf.deck.panels;
  }
  private found = false;
  private last: [number, number] = [0, 0];
  private leave(): void {
    this.w.picker.leave();
    this.over = null;
    this.found = false;
  }
  private press(x: number, y: number): void {
    const { picker, cam } = this.w;
    const here = this.to.here();
    if (!here) return;
    picker.point(x, y);
    if (here === 'projects') {
      const m = picker.mesh(cam, this.panels.list);
      if (m) {
        const i = this.panels.list.indexOf(m);
        if (i === this.panels.front) this.to.open(m.name);
        else this.panels.show(i);
        return;
      }
    }
    if (here === 'skills') {
      const m = picker.mesh(
        cam,
        this.w.marksOf.tree.skills.handles.filter((h) => {
          const c = this.w.marksOf.tree.skills.chosen;
          return c < 0 || +h.name === c;
        }),
      );
      if (m) {
        this.to.skill(+m.name);
        return;
      }
    }
    if (this.w.finds.press(cam, x, y, this.w.time)) return;
    picker.look(cam, here);
    const t = picker.target;
    if (t) {
      this.leave();
      this.to.go(t);
    }
  }
  /** Once a frame, before drawing: what the pointer rests on, the light on it, and the shape of the cursor. */
  update(time: number, dt: number): void {
    const { picker, cam } = this.w;
    const here = this.to.here();
    if (!here) picker.leave();
    if (this.fresh && here) {
      this.fresh = false;
      if (here === 'projects') this.over = picker.mesh(cam, this.panels.list);
      else if (here === 'skills') {
        const t = this.w.marksOf.tree.skills;
        this.over = picker.mesh(
          cam,
          t.handles.filter((h) => t.chosen < 0 || +h.name === t.chosen),
        );
      }
      picker.look(cam, this.over ? null : here);
      this.found = !this.over && this.w.finds.under(cam, ...this.last) !== null;
    }
    if (here !== 'projects' && here !== 'skills') this.over = null;
    const { hover, herald } = picker.update(cam, dt, time);
    this.w.point(herald);
    if (hover || this.shown) this.to.hover(hover);
    this.shown = !!hover;
    if (!here) this.found = false;
    const c =
      hover || this.found
        ? 'pointer'
        : this.dragging
          ? 'grabbing'
          : this.over
            ? here === 'skills' || this.over === this.panels.list[this.panels.front]
              ? 'pointer'
              : 'grab'
            : '';
    if (this.canvas.style.cursor !== c) this.canvas.style.cursor = c;
  }
  dispose(): void {
    this.stop.abort();
    this.canvas.style.cursor = '';
  }
}
