import type { BufferGeometry } from 'three/webgpu';
import { PANE } from './billboard-plan';

/** Rolls a flat shape round the tower: what was across becomes an angle, what stood proud stays proud. */
export function roll(g: BufferGeometry, r0: number = PANE.r): BufferGeometry {
  const p = g.attributes.position!;
  const n = g.attributes.normal!;
  for (let i = 0; i < p.count; i++) {
    const a = p.getX(i) / r0;
    const s = Math.sin(a);
    const c = Math.cos(a);
    const r = r0 + p.getZ(i);
    const nx = n.getX(i);
    const nz = n.getZ(i);
    p.setXYZ(i, s * r, p.getY(i), c * r);
    n.setXYZ(i, nx * c + nz * s, n.getY(i), nz * c - nx * s);
  }
  return g;
}

/** How many lines a text takes at a width. */
export const lines = (x: CanvasRenderingContext2D, text: string, width: number): number => {
  let n = 1;
  let line = '';
  for (const w of text.split(' ')) {
    const t = line ? `${line} ${w}` : w;
    if (x.measureText(t).width > width && line) {
      n++;
      line = w;
    } else line = t;
  }
  return n;
};
