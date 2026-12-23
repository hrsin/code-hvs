// The matrix key, drawn on a 2D canvas at any size: a raised pill whose label is a dot grid, digital rain in
// a circle round the pointer, and on a press the rain floods the pill and decodes a word (timeline.ts).
// Every size is scaled from the 96 px tall original by k = height / 96.
import { cl, hsh } from './math';
import { GLYPHS, envelope, slots } from './timeline';

/** A key's colours, black and white only. The "r,g,b" triples are mixed with an alpha where they are used. */
export interface Palette {
  /** the dots, the rain and the outline */
  light: string;
  /** the head of each rain column */
  head: string;
  /** the face, top to bottom */
  top: string;
  bottom: string;
  /** the band the word decodes on */
  band: string;
  /** the soft glow under the key */
  shade: string;
  /** the rim's highlight */
  sheen: string;
  /** the glow of the rain's heads and the decoded letters, and the letters once settled */
  lit: string;
}
/** the reference's look: a dark pill with white dots */
export const FERRO: Palette = {
  light: '242,241,238',
  head: '#ffffff',
  top: '#202023',
  bottom: '#141416',
  band: '12,12,14',
  shade: '255,255,255',
  sheen: '255,255,255',
  lit: '255,255,255',
};
/** the owner's inversion (2026-12-21): a white pill with black dots, dark rain and a dark decode */
export const INK: Palette = {
  light: '18,18,20',
  head: '#000000',
  top: '#f6f5f1',
  bottom: '#e4e3de',
  band: '246,245,241',
  shade: '255,255,255',
  sheen: '0,0,0',
  lit: '0,0,0',
};

export type Dot = { x: number; y: number; lit: boolean };
export type Cell = { x: number; y: number; ci: number; row: number; sp: number; ph: number };

export interface Key {
  /** the pill's box inside the canvas (the canvas has room round it for the glow) */
  x: number;
  y: number;
  w: number;
  h: number;
  k: number;
  /** the rain's and the decode's unit: 1 / the key's on-screen scale, so their glyphs show at the reference's size */
  g: number;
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

// the label's dots: radius (px on the reference's 6 px pitch) and alpha. The letters' are far larger than the
// reference's 1.8 and nearly touch, so that a word reads at a glance (owner, 2026-12-22).
const LIT_R = 2.75;
const DIM_R = 1.2;
const LIT_A = 1;
const DIM_A = 0.12;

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
  const { k, g } = K;
  const L = P.light;
  const R = 96 * k; // hover radius
  const cx = K.x + K.w / 2;
  const cy = K.y + K.h / 2;
  const env = envelope(e);

  // raised key: a soft white under-glow, a top-lit gradient, a bright-topped rim
  c.save();
  pill(c, K);
  c.shadowColor = `rgba(${P.shade},.07)`;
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
  rim.addColorStop(0, `rgba(${P.sheen},.2)`);
  rim.addColorStop(0.35, `rgba(${P.sheen},.03)`);
  rim.addColorStop(0.7, `rgba(${P.sheen},0)`);
  rim.addColorStop(1, `rgba(${P.sheen},.06)`);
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
      const rad = (d.lit ? LIT_R : DIM_R) * u;
      if (under <= 0) {
        const p = d.lit ? lit : dim;
        p.moveTo(d.x + rad, d.y);
        p.arc(d.x, d.y, rad, 0, 7);
        continue;
      }
      const a = (d.lit ? LIT_A : DIM_A) * (1 - under * 0.85) * env.dots;
      if (a < 0.01) continue;
      c.fillStyle = `rgba(${L},${a})`;
      c.beginPath();
      c.arc(d.x, d.y, rad, 0, 7);
      c.fill();
    }
    c.fillStyle = `rgba(${L},${LIT_A * env.dots})`;
    c.fill(lit);
    c.fillStyle = `rgba(${L},${DIM_A * env.dots})`;
    c.fill(dim);
  }

  c.save();
  pill(c, K);
  c.clip();
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = `600 ${12 * g}px ${K.font}`;
  // digital rain: columns of glyphs with a bright head and a fading trail
  const top = K.y - 60 * g;
  for (const ce of K.cells) {
    const dy = ((t * ce.sp * env.speed + ce.ph) % (300 * g)) + top - ce.y;
    const trail = dy >= 0 && dy < 220 * g ? Math.exp(-dy / (70 * g)) : 0;
    const head = dy >= 0 && dy < 13 * g;
    const hov = h * cl(1 - (Math.hypot(ce.x - s.cx, ce.y - s.cy) - R * 0.6) / (R * 0.4));
    const a = Math.max(
      hov * (0.18 + 0.82 * trail) * (e < 0 ? 1 : env.out),
      env.rain * (0.12 + 0.88 * trail),
    );
    if (a < 0.02) continue;
    const tick = Math.floor(t * 14 * env.speed + hsh(ce.ci, ce.row) * 9);
    const ch = GLYPHS[Math.floor(hsh(ce.ci, ce.row, tick) * GLYPHS.length)]!;
    if (head) {
      c.shadowColor = `rgba(${P.lit},.9)`;
      c.shadowBlur = 8 * g;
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
    c.fillRect(K.x, cy - 24 * g, K.w, 48 * g);
    const n = Math.max([...first].length, [...(second ?? '')].length);
    const pitch = Math.min(30 * g, (K.w - K.h * 0.6) / n);
    c.font = `600 ${(pitch * 28) / 30}px ${K.font}`;
    for (const sl of slots(e, t, first, second)) {
      c.shadowColor = `rgba(${P.lit},.95)`;
      c.shadowBlur = (sl.done ? 14 : 6) * g;
      const pulse = sl.done ? 0.8 + 0.2 * Math.sin(e * 5 + sl.i) : 0.75;
      const col = sl.done ? `rgba(${P.lit},${pulse})` : `rgb(${L})`;
      glyph(c, sl.ch, cx + sl.x * pitch, cy + g, col, sl.a);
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
