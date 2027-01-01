import type { Kit, P3 } from '../kit';
import type { SkillGroup } from '../../sections';
import { tube } from '../form-parts';
import { type Face, tips } from './skill-plan';
import { lineWidth } from '../../life/signs';
import { glyph } from '../../life/letters';

/** Height of a sign's foot above its tip, height of its letters, the most a line may measure, and the letters of a sign with two lines. */
export const FOOT = 0.9;

/** Pixels to a metre on the sheet, and how far from a stroke the sheet still knows its distance, in metres. */
const DOTS = 15;

export const REACH = 0.9;

/** The letters as a field of distances: every stroke drawn many times, each time thinner and lighter. An edge taken from such a field is exact at any size. */
export function write(faces: readonly Face[]): {
  canvas: HTMLCanvasElement;
  cells: { x: number; y: number; w: number; h: number }[];
} {
  const W = 2048;
  const canvas = document.createElement('canvas');
  const x = canvas.getContext('2d')!;
  let u = 0;
  let v = 0;
  let tall = 0;
  const cells = faces.map((f) => {
    const w = Math.ceil(f.w * DOTS);
    const h = Math.ceil(f.h * DOTS);
    if (u + w > W) {
      u = 0;
      v += tall + 2;
      tall = 0;
    }
    const c = { x: u, y: v, w, h };
    u += w + 2;
    tall = Math.max(tall, h);
    return c;
  });
  canvas.width = W;
  canvas.height = v + tall;
  x.fillStyle = '#000';
  x.fillRect(0, 0, W, canvas.height);
  x.lineCap = x.lineJoin = 'round';
  const steps = Math.ceil(REACH * DOTS * 1.6);
  faces.forEach((f, k) => {
    const c = cells[k]!;
    const n = f.lines.length;
    const path = new Path2D();
    f.lines.forEach((line, i) => {
      let a = f.w / 2 - lineWidth(line, f.size) / 2;
      const base = f.h / 2 - f.size / 2 + (n > 1 ? (0.5 - i) * (f.size + 0.8) : 0);
      for (const ch of line) {
        const g = glyph(ch);
        for (const st of g.strokes) {
          st.forEach(([p, q], j) => {
            const X = c.x + (a + p * f.size * 0.96) * DOTS;
            const Y = c.y + c.h - (base + q * f.size) * DOTS;
            if (j) path.lineTo(X, Y);
            else path.moveTo(X, Y);
          });
        }
        a += (g.w + 0.22) * f.size;
      }
    });
    x.save();
    x.beginPath();
    x.rect(c.x, c.y, c.w, c.h);
    x.clip();
    for (let i = 0; i < steps; i++) {
      const d = REACH * (1 - (i + 0.5) / steps);
      x.lineWidth = d * 2 * DOTS;
      const l = Math.round((1 - d / REACH) * 255);
      x.strokeStyle = `rgb(${l},${l},${l})`;
      x.stroke(path);
    }
    x.restore();
  });
  return { canvas, cells };
}

/** The limbs that carry the signs: one to a side of every row, with a stalk for the inner sign and its own tip for the outer one, and two posts on each tip. */
export function limbs(
  k: Kit,
  groups: readonly SkillGroup[],
  face: number,
  trunk: (y: number) => number,
  slim = false,
): void {
  const s = Math.sin(face);
  const c = Math.cos(face);
  const w = (x: number, y: number, z: number): P3 => [c * x + s * z, y, -s * x + c * z];
  const line = (p: readonly P3[], r0: number, r1: number): void => {
    for (let i = 0; i + 1 < p.length; i++) {
      tube(k, p[i]!, p[i + 1]!, r0 + ((r1 - r0) * i) / p.length, 'satinAluminium', 8);
      const lift = (q: P3, f: number): P3 => [
        q[0],
        q[1] + (r0 + ((r1 - r0) * f) / p.length) * 0.98,
        q[2],
      ];
      tube(k, lift(p[i]!, i), lift(p[i + 1]!, i + 1), 0.17, 'gold', 5);
    }
  };
  const cup = (p: P3, r: number): void => {
    k.lathe(
      'satinAluminium',
      p[0],
      p[2],
      [
        [0.3, p[1] - r * 1.3],
        [r * 0.62, p[1] - r * 0.75],
        [r, p[1] - 0.1],
        [r * 0.9, p[1]],
        [r * 0.7, p[1] - 0.22],
      ],
      16,
      { drip: 0.6 },
    );
    k.lathe(
      'gold',
      p[0],
      p[2],
      [
        [r * 1.0, p[1] - 0.24],
        [r * 1.08, p[1] - 0.1],
        [r * 0.98, p[1] + 0.04],
      ],
      16,
    );
    k.lathe(
      'darkSteel',
      p[0],
      p[2],
      [
        [r * 0.62, p[1] - 0.16],
        [0.01, p[1] - 0.1],
      ],
      12,
      { relief: 3 },
      true,
      'lamp',
    );
  };
  const all = tips(groups, slim);
  for (const t of all) {
    const e = Math.sign(t.x);
    const y = t.y;
    const r = trunk(y - 9) - 1;
    const p = w(t.x, y, t.z);
    cup(p, Math.abs(t.x) > 60 ? 2.1 : 1.8);
    for (const o of [-1, 1]) {
      const q = w(t.x + o * 1.15, y, t.z);
      tube(k, [q[0], y - 0.2, q[2]], [q[0], y + FOOT + 0.3, q[2]], 0.2, 'bronze', 6);
    }
    if (Math.abs(t.x) > 60) {
      const pts = Array.from({ length: 10 }, (_, i) => {
        const u = i / 9;
        return w(
          e * (r * 0.8 + (Math.abs(t.x) - r * 0.8) * u),
          y - 2.5 - 7.5 * (1 - u) ** 1.6 - 1.4 * Math.sin(u * Math.PI),
          r * 0.5 + (t.z - r * 0.5) * u,
        );
      });
      line(pts, 1.25, 0.5);
    } else {
      const pts = Array.from({ length: 7 }, (_, i) => {
        const u = i / 6;
        return w(
          e * (r * 0.75 + (Math.abs(t.x) - r * 0.75) * u),
          y - 2.2 - 6.5 * (1 - u) ** 1.8,
          r * 0.62 + (t.z - r * 0.62) * u,
        );
      });
      line(pts, 1.05, 0.45);
    }
  }
}
