// The matrix key, drawn on a 2D canvas at any size: a raised dark pill whose label is a dot grid, digital rain in
// a circle round the pointer, and on a press the rain floods the pill and decodes a word (timeline.ts).
// Every size is scaled from the 96 px tall original by k = height / 96.
import { cl, hsh, seeded } from './math';
import { GLYPHS, envelope, slots } from './timeline';

/** The Ferro look: black and white only. `light` is an "r,g,b" triple. */
export interface Palette {
  light: string;
  head: string;
  top: string;
  bottom: string;
  band: string;
}
export const FERRO: Palette = {
  light: '242,241,238',
  head: '#ffffff',
  top: '#202023',
  bottom: '#141416',
  band: '12,12,14',
};

type Dot = { x: number; y: number; lit: boolean };
type Cell = { x: number; y: number; ci: number; row: number; sp: number; ph: number };

export interface Key {
  /** the pill's box inside the canvas (the canvas has room round it for the glow) */
  x: number;
  y: number;
  w: number;
  h: number;
  k: number;
  font: string;
  pitch: number;
  dots: Dot[];
  cells: Cell[];
}

/** what the key is doing: t = clock (s), h = hover 0–1, (cx, cy) = pointer in canvas px, e = s since the press or -1 */
export interface KeyState {
  t: number;
  h: number;
  cx: number;
  cy: number;
  e: number;
}

const pill = (c: CanvasRenderingContext2D, K: Key, inset = 0) => {
  c.beginPath();
  c.roundRect(K.x + inset, K.y + inset, K.w - 2 * inset, K.h - 2 * inset, K.h / 2 - inset);
};

/** signed distance to the pill's edge, negative inside */
export function sdKey(K: Key, px: number, py: number): number {
  const r = K.h / 2;
  const qx = Math.abs(px - K.x - K.w / 2) - (K.w / 2 - r);
  const qy = Math.abs(py - K.y - r);
  // a capsule: the distance to its middle segment, less the radius
  return Math.hypot(Math.max(qx, 0), qy) - r;
}

/** The label's size: as large as the original's 46 px allows, smaller until it fits the pill's straight part. */
function fitLabel(
  c: CanvasRenderingContext2D,
  label: string,
  family: string,
  w: number,
  h: number,
  k: number,
) {
  c.font = `700 100px ${family}`;
  const per = c.measureText(label).width / 100 || 1;
  return Math.max(10, Math.min(46 * k, (w - h * 0.9) / per));
}

/** Builds the dot grid (lit where the label is) and the rain cells for a pill of w × h at (x, y). */
export function buildKey(
  label: string,
  family: string,
  x: number,
  y: number,
  w: number,
  h: number,
): Key {
  const k = h / 96;
  const o = document.createElement('canvas');
  o.width = Math.max(1, Math.ceil(w));
  o.height = Math.max(1, Math.ceil(h));
  const m = o.getContext('2d', { willReadFrequently: true });
  const size = m ? fitLabel(m, label, family, w, h, k) : 46 * k;
  const pitch = Math.max(2.5, (size * 6) / 46);
  const K: Key = { x, y, w, h, k, font: family, pitch, dots: [], cells: [] };
  let alpha: Uint8ClampedArray | null = null;
  if (m) {
    m.fillStyle = '#fff';
    m.font = `700 ${size}px ${family}`;
    m.textAlign = 'center';
    m.textBaseline = 'middle';
    m.fillText(label, w / 2, h / 2 + 2 * k);
    alpha = m.getImageData(0, 0, o.width, o.height).data;
  }
  const edge = (pitch * 4) / 6;
  for (let dy = (pitch * 5) / 6; dy < h; dy += pitch) {
    for (let dx = (pitch * 5) / 6; dx < w; dx += pitch) {
      if (sdKey(K, x + dx, y + dy) > -edge) continue;
      const lit = !!alpha && alpha[(Math.floor(dy) * o.width + Math.floor(dx)) * 4 + 3]! > 70;
      K.dots.push({ x: x + dx, y: y + dy, lit });
    }
  }
  const r = seeded(3);
  let ci = 0;
  for (let cx = x - 60 * k; cx <= x + w + 60 * k; cx += 12 * k, ci++) {
    const sp = (260 + r() * 420) * k;
    const ph = r() * 600 * k;
    for (let cy = y - 8 * k, row = 0; cy <= y + h + 8 * k; cy += 13 * k, row++)
      K.cells.push({ x: cx, y: cy, ci, row, sp, ph });
  }
  return K;
}

const glyph = (
  c: CanvasRenderingContext2D,
  ch: string,
  x: number,
  y: number,
  col: string,
  a: number,
) => {
  c.globalAlpha = a;
  c.fillStyle = col;
  c.fillText(ch, x, y);
};

/** Draws the key. `first`/`second` are the words a press decodes. */
export function drawKey(
  c: CanvasRenderingContext2D,
  K: Key,
  s: KeyState,
  P: Palette,
  first = '',
  second?: string,
) {
  const { h, t, e } = s;
  const { k } = K;
  const L = P.light;
  const R = 96 * k; // hover radius
  const cx = K.x + K.w / 2;
  const cy = K.y + K.h / 2;
  const env = envelope(e);

  // raised key: a soft white under-glow, a top-lit gradient, a bright-topped rim
  c.save();
  pill(c, K);
  c.shadowColor = 'rgba(255,255,255,.07)';
  c.shadowOffsetY = 8 * k;
  c.shadowBlur = 22 * k;
  const face = c.createLinearGradient(0, K.y, 0, K.y + K.h);
  face.addColorStop(0, P.top);
  face.addColorStop(1, P.bottom);
  c.fillStyle = face;
  c.fill();
  c.restore();
  pill(c, K, 1);
  const rim = c.createLinearGradient(0, K.y, 0, K.y + K.h);
  rim.addColorStop(0, 'rgba(255,255,255,.2)');
  rim.addColorStop(0.35, 'rgba(255,255,255,.03)');
  rim.addColorStop(0.7, 'rgba(255,255,255,0)');
  rim.addColorStop(1, 'rgba(255,255,255,.06)');
  c.strokeStyle = rim;
  c.lineWidth = 1;
  c.stroke();
  pill(c, K);
  c.strokeStyle = `rgba(${L},${0.1 + 0.35 * h})`;
  c.stroke();
  if (h > 0) {
    const g = c.createRadialGradient(s.cx, s.cy, 0, s.cx, s.cy, 220 * k);
    g.addColorStop(0, `rgba(${L},${0.1 * h})`);
    g.addColorStop(1, `rgba(${L},0)`);
    c.fillStyle = g;
    c.fillRect(0, 0, c.canvas.width, c.canvas.height);
  }

  // the dot label; dots under the pointer make way for the rain. Untouched dots go in two batched paths.
  if (env.dots > 0.01) {
    const u = K.pitch / 6;
    const lit = new Path2D();
    const dim = new Path2D();
    for (const d of K.dots) {
      const under = h * cl(1 - (Math.hypot(d.x - s.cx, d.y - s.cy) - R * 0.55) / (R * 0.45));
      const rad = (d.lit ? 1.8 : 1.4) * u;
      if (under <= 0) {
        const p = d.lit ? lit : dim;
        p.moveTo(d.x + rad, d.y);
        p.arc(d.x, d.y, rad, 0, 7);
        continue;
      }
      const a = (d.lit ? 0.9 : 0.12) * (1 - under * 0.85) * env.dots;
      if (a < 0.01) continue;
      c.fillStyle = `rgba(${L},${a})`;
      c.beginPath();
      c.arc(d.x, d.y, rad, 0, 7);
      c.fill();
    }
    c.fillStyle = `rgba(${L},${0.9 * env.dots})`;
    c.fill(lit);
    c.fillStyle = `rgba(${L},${0.12 * env.dots})`;
    c.fill(dim);
  }

  c.save();
  pill(c, K);
  c.clip();
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = `600 ${12 * k}px ${K.font}`;
  // digital rain: columns of glyphs with a bright head and a fading trail
  const top = K.y - 60 * k;
  for (const ce of K.cells) {
    const dy = ((t * ce.sp * env.speed + ce.ph) % (300 * k)) + top - ce.y;
    const trail = dy >= 0 && dy < 220 * k ? Math.exp(-dy / (70 * k)) : 0;
    const head = dy >= 0 && dy < 13 * k;
    const hov = h * cl(1 - (Math.hypot(ce.x - s.cx, ce.y - s.cy) - R * 0.6) / (R * 0.4));
    const a = Math.max(
      hov * (0.18 + 0.82 * trail) * (e < 0 ? 1 : env.out),
      env.rain * (0.12 + 0.88 * trail),
    );
    if (a < 0.02) continue;
    const tick = Math.floor(t * 14 * env.speed + hsh(ce.ci, ce.row) * 9);
    const ch = GLYPHS[Math.floor(hsh(ce.ci, ce.row, tick) * GLYPHS.length)]!;
    if (head) {
      c.shadowColor = 'rgba(255,255,255,.9)';
      c.shadowBlur = 8 * k;
    }
    glyph(c, ch, ce.x, ce.y, head ? P.head : `rgb(${L})`, a);
    c.shadowBlur = 0;
  }
  c.globalAlpha = 1;
  if (env.flash > 0.002) {
    c.fillStyle = `rgba(${L},${env.flash})`;
    c.fillRect(K.x, K.y, K.w, K.h);
  }

  // the decode: a dark band, then the letters
  if (e > 0.3 && env.out < 1 && first) {
    c.fillStyle = `rgba(${P.band},${0.82 * env.band})`;
    c.fillRect(K.x, cy - 24 * k, K.w, 48 * k);
    const n = Math.max([...first].length, [...(second ?? '')].length);
    const pitch = Math.min(30 * k, (K.w - K.h * 0.6) / n);
    c.font = `600 ${(pitch * 28) / 30}px ${K.font}`;
    for (const sl of slots(e, t, first, second)) {
      c.shadowColor = 'rgba(255,255,255,.95)';
      c.shadowBlur = (sl.done ? 14 : 6) * k;
      const pulse = sl.done ? 0.8 + 0.2 * Math.sin(e * 5 + sl.x) : 0.75;
      const col = sl.done ? `rgba(255,255,255,${pulse})` : `rgb(${L})`;
      glyph(c, sl.ch, cx + sl.x * pitch, cy + k, col, sl.a);
      c.shadowBlur = 0;
    }
    c.globalAlpha = 1;
  }
  c.restore();

  // the outline breathes while a press plays
  if (e > 0.8) {
    pill(c, K);
    c.strokeStyle = `rgba(${L},${0.25 + 0.35 * env.breathe * (1 - env.out)})`;
    c.lineWidth = 1.5;
    c.globalAlpha = 1 - env.out * 0.8;
    c.stroke();
    c.globalAlpha = 1;
  }
}
