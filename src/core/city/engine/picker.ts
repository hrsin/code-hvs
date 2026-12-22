import * as THREE from 'three';
import type { SectionId } from './timeline';

// Hover/click on landmarks. Ray tests run against simple bounding volumes (never meshes), at
// most once per frame and only after the pointer actually moved.

export interface Target {
  id: string;
  label: string;
  section: SectionId;
  volume: THREE.Sphere | THREE.Box3;
  setHover?(v: number): void;
}

export interface HoverInfo {
  id: string;
  label: string;
  section: SectionId;
  x: number;
  y: number;
}

export class Picker {
  private ray = new THREE.Raycaster();
  private ndc = new THREE.Vector2();
  private hit = new THREE.Vector3();
  private dirty = false;
  private px = 0;
  private py = 0;
  private hoverLevels = new Map<string, number>();
  enabled = true;
  current: Target | null = null;
  /** what update() last reported: move() and leave() drop the target between two updates */
  private told: Target | null = null;

  private targets: Target[];
  constructor(targets: Target[]) {
    this.targets = targets;
  }

  move(x: number, y: number, w: number, h: number, overUi: boolean): void {
    this.px = x;
    this.py = y;
    this.ndc.set((x / w) * 2 - 1, -(y / h) * 2 + 1);
    this.dirty = true;
    if (overUi) {
      this.current = null;
      this.dirty = false;
    }
  }

  leave(): void {
    this.current = null;
    this.dirty = false;
  }

  /** Returns true if the hovered target changed. `except`: a target that can't be hovered or clicked just now. */
  update(camera: THREE.Camera, dt: number, except?: string): boolean {
    if (this.current && this.current.id === except) this.current = null;
    if (this.dirty && this.enabled) {
      this.dirty = false;
      this.ray.setFromCamera(this.ndc, camera);
      let best: Target | null = null;
      let bestD = Infinity;
      for (const t of this.targets) {
        if (t.id === except) continue;
        const p =
          t.volume instanceof THREE.Sphere
            ? this.ray.ray.intersectSphere(t.volume, this.hit)
            : this.ray.ray.intersectBox(t.volume, this.hit);
        if (!p) continue;
        const d = p.distanceTo(this.ray.ray.origin);
        if (d < bestD) {
          bestD = d;
          best = t;
        }
      }
      this.current = best;
    }
    const changed = this.current !== this.told;
    this.told = this.current;
    // ease hover glow in and out
    for (const t of this.targets) {
      const goal = t === this.current ? 1 : 0;
      const v = this.hoverLevels.get(t.id) ?? 0;
      const nv = v + (goal - v) * Math.min(1, dt * 6);
      if (Math.abs(nv - v) > 1e-4 || (goal === 0 && v !== 0)) {
        this.hoverLevels.set(t.id, Math.abs(nv) < 1e-3 ? 0 : nv);
        t.setHover?.(nv);
      }
    }
    return changed;
  }

  info(): HoverInfo | null {
    const c = this.current;
    return c ? { id: c.id, label: c.label, section: c.section, x: this.px, y: this.py } : null;
  }
}
