import type { Project, Visual } from '../content';
import { CAR, WHEELS } from './car';
import { CARD_H, CARD_W, CUT } from './geometry';
import { easeInOut, easeOut, prog, SETTLED } from './motion';

// Each project card's face, drawn with the 2D canvas into its own 960 × 1248 canvas every frame (in card px under a
// 2.4 × transform). tl is the card's own time (−1 waiting, 0 as it arrives in the middle, SETTLED once it has
// settled); t is the live clock; content is the intro's fade-in.
//
// A card is one of the city's signs: an LED destination board along the top (the metro's), a dark screen with a
// drawing of the project itself, and the name plate under it, its tags wired to a bus like nodes on a CAN network.

type Ctx = CanvasRenderingContext2D;
const W = CARD_W,
  H = CARD_H;
/**
 * The face's colours. The scene palette (palette.ts) sets these from the scene's light; the defaults are the
 * reference's navy glass and blue-white ink. `alpha` scales the small labels' alphas so they pass 4.5 : 1.
 */
export const FACE = {
  glassTop: '#0d1330',
  glassBot: '#070a19',
  ink: [238, 243, 255] as [number, number, number],
  cool: [170, 195, 255] as [number, number, number],
  alpha: 1,
  accents: new Map<string, string>(), // content accent → accent tuned to the scene
  glows: new Map<string, string>(), // content accent → its light on the dark screen
};
const inkHex = () => '#' + FACE.ink.map((v) => v.toString(16).padStart(2, '0')).join('');
// the city's own type (styles.css: --display, --mono)
const SANS = "'Chakra Petch', 'IBM Plex Sans', system-ui, sans-serif";
const MONO = "'IBM Plex Mono', ui-monospace, Consolas, monospace";

/** "#rrggbb" and an alpha → "rgba(r,g,b,a)" */
export function rgba(hex: string, a: number) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`;
}
const ink = (a: number) => `rgba(${FACE.ink.join(',')},${Math.min(1, a * FACE.alpha)})`;
const cool = (a: number) => `rgba(${FACE.cool.join(',')},${Math.min(1, a * FACE.alpha)})`;

/** light that shows on the screen, which is dark by day and by night */
const LIT = (a: number) => `rgba(226,236,255,${a})`;
const COPPER = '#ffb15c';
const SCREEN = '#04050b';
/** the LED board's height, and the screen's bottom edge (deeper when there is no number to show under the name) */
const LED = 46;
const screenEnd = (pr: Project) => (pr.stat ? 236 : 302);

export function drawFace(
  c: Ctx,
  pr: Project,
  index: number,
  tl: number,
  t: number,
  content: number,
) {
  const tuned = FACE.accents.get(pr.accent) ?? pr.accent;
  const glow = FACE.glows.get(pr.accent) ?? pr.accent;
  const end = screenEnd(pr);
  const k = c.canvas.width / W; // the canvas's own scale (the reference draws at 2.4 ×)
  c.setTransform(k, 0, 0, k, 0, 0);
  c.globalAlpha = 1;
  c.textBaseline = 'alphabetic';
  c.textAlign = 'left';
  c.letterSpacing = '0px';
  c.setLineDash([]);

  // the plate
  const bg = c.createLinearGradient(0, end, 0, H);
  bg.addColorStop(0, FACE.glassTop);
  bg.addColorStop(1, FACE.glassBot);
  c.fillStyle = bg;
  c.fillRect(0, 0, W, H);

  // the screen
  c.save();
  c.beginPath();
  c.rect(0, 0, W, end);
  c.clip();
  c.fillStyle = SCREEN;
  c.fillRect(0, 0, W, end);
  const haze = c.createRadialGradient(W / 2, end, 0, W / 2, end, 300);
  haze.addColorStop(0, rgba(glow, 0.2));
  haze.addColorStop(1, rgba(glow, 0));
  c.fillStyle = haze;
  c.fillRect(0, 0, W, end);
  c.globalAlpha = content;
  c.lineCap = 'round';
  c.lineJoin = 'round';
  DRAW[pr.visual.type](c, glow, tl, t, LED, end);
  c.restore();
  c.fillStyle = 'rgba(0,0,0,0.25)';
  for (let y = LED; y < end; y += 3) c.fillRect(0, y, W, 1);

  c.globalAlpha = content;
  board(c, pr, index, glow, t);
  plate(c, pr, tuned, tl, end);
  c.globalAlpha = 1;

  // the neon tube along the bottom of the screen, and the frame with its two cut corners
  c.shadowColor = glow;
  c.shadowBlur = 10;
  c.fillStyle = glow;
  c.fillRect(0, end - 1, W, 2.5);
  c.shadowBlur = 0;
  c.strokeStyle = rgba(tuned, 0.75);
  c.lineWidth = 2.5;
  c.beginPath();
  c.moveTo(1, 1);
  c.lineTo(W - CUT, 1);
  c.lineTo(W - 1, CUT);
  c.lineTo(W - 1, H - 1);
  c.lineTo(CUT, H - 1);
  c.lineTo(1, H - CUT);
  c.closePath();
  c.stroke();
}

/** The size of a project's drawing on its card, in card px */
export const visualSize = (pr: Project) => ({ width: W, height: screenEnd(pr) - LED });

/** Only the drawing, on whatever is there, for the projects page. `k`: canvas px per card px */
export function drawVisual(c: Ctx, pr: Project, t: number, k: number, light: string) {
  c.setTransform(k, 0, 0, k, 0, -LED * k);
  c.globalAlpha = 1;
  c.textBaseline = 'alphabetic';
  c.textAlign = 'left';
  c.letterSpacing = '0px';
  c.setLineDash([]);
  c.save();
  c.lineCap = 'round';
  c.lineJoin = 'round';
  DRAW[pr.visual.type](c, light, SETTLED, t, LED, screenEnd(pr));
  c.restore();
}

/** The LED board: the project's number and kind, in dots, like the destination on the front of the train */
function board(c: Ctx, pr: Project, index: number, glow: string, t: number) {
  c.fillStyle = '#080203';
  c.fillRect(0, 0, W, LED);
  c.font = `700 19px ${SANS}`;
  c.letterSpacing = '1.2px';
  c.fillStyle = glow;
  c.fillText(`${String(index + 1).padStart(2, '0')} ▸ ${pr.kind.toUpperCase()}`, 24, 30);
  if (pr.status) {
    c.textAlign = 'right';
    c.globalAlpha *= 0.65 + 0.35 * Math.sin(t * 3);
    c.fillText(pr.status.toUpperCase(), W - 34, 30);
    c.textAlign = 'left';
  }
  c.letterSpacing = '0px';
  // the gaps between the LEDs
  c.fillStyle = 'rgba(8,2,3,0.5)';
  for (let y = 0; y < LED; y += 2.5) c.fillRect(0, y, W, 0.8);
  for (let x = 0; x < W; x += 2.5) c.fillRect(x, 0, 0.8, LED);
  c.fillStyle = rgba(glow, 0.35);
  c.fillRect(0, LED - 1, W, 1);
}

/** The name plate: name, tagline, the one number, and the tags as nodes on a bus */
function plate(c: Ctx, pr: Project, accent: string, tl: number, end: number) {
  c.font = `700 40px ${SANS}`;
  c.letterSpacing = '-0.8px';
  c.fillStyle = inkHex();
  c.fillText(pr.name, 26, end + 50);
  c.letterSpacing = '0px';
  c.font = `500 16px ${SANS}`;
  c.fillStyle = ink(0.74);
  wrap(c, pr.tagline, W - 54, 2).forEach((line, i) => c.fillText(line, 27, end + 80 + i * 22));

  if (pr.stat) {
    const { label, value, decimals, prefix = '', suffix = '', change } = pr.stat;
    const k = easeOut(prog(tl, 0.3, 1.6));
    c.font = `700 46px ${SANS}`;
    c.letterSpacing = '-1px';
    c.fillStyle = accent;
    const text = `${prefix}${(value * k).toFixed(decimals)}${suffix}`;
    c.fillText(text, 26, 408);
    const w = c.measureText(`${prefix}${value.toFixed(decimals)}${suffix}`).width;
    c.letterSpacing = '0px';
    c.font = `500 15px ${SANS}`;
    c.fillStyle = ink(0.74);
    c.fillText(change ? `${label}, ${change}` : label, 26 + w + 12, 406);
  }

  // the bus: two wires across the plate, a drop to every node, a terminator at the end
  const y = 440;
  c.strokeStyle = rgba(accent, 0.7);
  c.lineWidth = 1.5;
  c.beginPath();
  c.moveTo(0, y);
  c.lineTo(W - 34, y);
  c.moveTo(0, y + 5);
  c.lineTo(W - 34, y + 5);
  c.stroke();
  c.strokeRect(W - 34, y - 3, 9, 11);
  c.font = `500 12px ${MONO}`;
  let x = 26;
  for (const tag of pr.tags) {
    const w = Math.round(c.measureText(tag).width) + 18;
    if (x + w > W - 24) break;
    c.strokeStyle = rgba(accent, 0.7);
    c.beginPath();
    c.moveTo(x + 14, y);
    c.lineTo(x + 14, y + 24);
    c.moveTo(x + 20, y + 5);
    c.lineTo(x + 20, y + 24);
    c.stroke();
    c.strokeStyle = cool(0.45);
    c.beginPath();
    c.moveTo(x, y + 24);
    c.lineTo(x + w - 7, y + 24);
    c.lineTo(x + w, y + 31);
    c.lineTo(x + w, y + 50);
    c.lineTo(x + 7, y + 50);
    c.lineTo(x, y + 43);
    c.closePath();
    c.stroke();
    c.fillStyle = ink(0.85);
    c.fillText(tag, x + 9, y + 41.5);
    x += w + 9;
  }
}

/** Breaks text into at most `max` lines of at most `width` px; the last one ends in "…" if it had to be cut */
function wrap(c: Ctx, text: string, width: number, max: number) {
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(' ')) {
    const next = line ? `${line} ${word}` : word;
    if (c.measureText(next).width <= width || !line) line = next;
    else {
      lines.push(line);
      line = word;
    }
  }
  if (line) lines.push(line);
  if (lines.length > max) {
    lines.length = max;
    lines[max - 1] = `${lines[max - 1].replace(/\s*\S*$/, '')}…`;
  }
  return lines;
}

// ---- the drawings: each fills the screen from y0 to y1 ----

type Draw = (c: Ctx, accent: string, tl: number, t: number, y0: number, y1: number) => void;

const DRAW: Record<Visual['type'], Draw> = {
  /** Six copper layers, lifted apart; signals leave the processor along the top one */
  board(c, accent, tl, t, y0, y1) {
    const S = (y1 - y0) / 190;
    const open = easeInOut(prog(tl, 0.1, 1.5)) * (0.9 + 0.1 * Math.sin(t * 0.8));
    const gap = (4 + 12 * open) * S;
    const cx = W / 2,
      base = (y0 + y1) / 2 + gap * 2.5;
    const at = (x: number, y: number, z: number): [number, number] => [
      cx + (x - y) * 1.12 * S,
      base + (x + y) * 0.4 * S - z * gap,
    ];
    const poly = (pts: [number, number][], z: number) => {
      c.beginPath();
      pts.forEach(([x, y], i) => (i ? c.lineTo(...at(x, y, z)) : c.moveTo(...at(x, y, z))));
      c.closePath();
    };
    const A = 60;
    const outline: [number, number][] = [
      [-A, -A],
      [A - 14, -A],
      [A, -A + 14],
      [A, A],
      [-A + 14, A],
      [-A, A - 14],
    ];
    for (let z = 0; z < 6; z++) {
      poly(outline, z);
      c.fillStyle = z === 5 ? 'rgba(8,26,32,0.94)' : 'rgba(6,10,20,0.82)';
      c.fill();
      c.strokeStyle = z === 5 ? accent : rgba(accent, 0.3 + z * 0.07);
      c.lineWidth = z === 5 ? 2 : 1.3;
      c.stroke();
      if (z === 5) break;
      // an inner layer shows at its edges: planes and routing
      c.strokeStyle = z % 2 ? 'rgba(255,177,92,0.5)' : rgba(accent, 0.35);
      c.lineWidth = 1;
      c.beginPath();
      for (let i = -4; i <= 4; i++) {
        c.moveTo(...at(i * 12, A - 3, z));
        c.lineTo(...at(i * 12, A - 12, z));
        c.moveTo(...at(A - 3, i * 12, z));
        c.lineTo(...at(A - 12, i * 12, z));
      }
      c.stroke();
    }
    // top copper: traces from the processor to the connectors, with a signal on each
    const traces: [number, number][][] = [
      [
        [-16, -8],
        [-34, -8],
        [-44, -18],
        [-44, -50],
      ],
      [
        [-16, 4],
        [-30, 4],
        [-40, 14],
        [-40, 46],
      ],
      [
        [-6, 16],
        [-6, 30],
        [8, 44],
        [8, 56],
      ],
      [
        [8, 16],
        [8, 26],
        [22, 40],
        [40, 40],
      ],
      [
        [16, 6],
        [36, 6],
        [46, 16],
        [46, 24],
      ],
      [
        [16, -8],
        [30, -8],
        [42, -20],
        [42, -40],
      ],
      [
        [2, -16],
        [2, -34],
        [-12, -48],
        [-24, -48],
      ],
    ];
    traces.forEach((tr, i) => {
      c.strokeStyle = 'rgba(255,177,92,0.75)';
      c.lineWidth = 1.6;
      c.beginPath();
      tr.forEach(([x, y], j) => (j ? c.lineTo(...at(x, y, 5)) : c.moveTo(...at(x, y, 5))));
      c.stroke();
      const p = along(tr, (t * 0.45 + i * 0.37) % 1);
      c.fillStyle = '#fff';
      dot(c, ...at(p[0], p[1], 5), 2.2);
      const [ex, ey] = tr[tr.length - 1];
      c.strokeStyle = COPPER;
      const [px, py] = at(ex, ey, 5);
      c.beginPath();
      c.ellipse(px, py, 4, 2.2, 0, 0, 7);
      c.stroke();
    });
    poly(
      [
        [-16, -16],
        [16, -16],
        [16, 16],
        [-16, 16],
      ],
      5,
    );
    c.fillStyle = '#0b0d14';
    c.fill();
    c.strokeStyle = LIT(0.85);
    c.lineWidth = 1.6;
    c.stroke();
    c.fillStyle = LIT(0.85);
    dot(c, ...at(-10, -10, 5), 1.6);
  },

  /** Cones down both sides of a bending track (blue left, yellow right, as at a Formula Student event) */
  lidar(c, accent, tl, t, y0, y1) {
    const cx = W / 2,
      yh = y0 + (y1 - y0) * 0.22,
      depth = (y1 - yh) * 1.75;
    const bend = (z: number) => 0.022 * z * z * Math.sin(t * 0.18);
    const at = (x: number, z: number): [number, number] => [
      cx + ((x + bend(z)) * 190) / z,
      yh + depth / z,
    ];
    const sweep = Math.sin(t * 1.5) * 1.15;
    const shown = easeOut(prog(tl, 0.1, 1.2));
    // returns off the ground, ring by ring; they flare as the beam passes
    for (let r = 0; r < 13; r++) {
      const R = 2.1 + r * r * 0.085 + r * 0.22;
      for (let i = -34; i <= 34; i++) {
        const a = (i / 34) * 1.1;
        const z = R * Math.cos(a);
        if (z < 1.75) continue;
        const [x, y] = at(R * Math.sin(a) * 1.5 - bend(z), z);
        const near = Math.exp(-Math.pow((a - sweep) / 0.16, 2));
        c.fillStyle = near > 0.12 ? rgba(accent, 0.35 + 0.65 * near) : LIT(0.2 * shown);
        c.fillRect(x, y, 1.8, 1.8);
      }
    }
    // the planned line, between the cones
    c.strokeStyle = rgba(accent, 0.8);
    c.lineWidth = 2;
    c.setLineDash([7, 7]);
    c.lineDashOffset = -t * 26;
    c.beginPath();
    for (let z = 1.9; z < 15; z += 0.5) c.lineTo(...at(0, z));
    c.stroke();
    c.setLineDash([]);
    const step = 1.9,
      roll = (t * 1.4) % step;
    for (let i = 7; i >= 0; i--) {
      const z = 2.3 + i * step - roll;
      if (z < 1.9) continue;
      for (const side of [-1, 1]) {
        const [x, y] = at(side * 1.25, z);
        const h = 74 / z;
        c.globalAlpha = Math.min(1, (15.5 - z) / 4) * shown;
        c.fillStyle = side < 0 ? '#4aa3ff' : '#ffd23f';
        c.beginPath();
        c.moveTo(x - h * 0.34, y);
        c.lineTo(x, y - h);
        c.lineTo(x + h * 0.34, y);
        c.fill();
        // found: the bracket the fusion puts round it
        if (z < 9) {
          const b = h * 0.62;
          c.strokeStyle = LIT(0.8);
          c.lineWidth = 1.2;
          c.beginPath();
          c.moveTo(x - b, y - h * 0.8);
          c.lineTo(x - b, y - h * 1.2);
          c.lineTo(x - b * 0.4, y - h * 1.2);
          c.moveTo(x + b, y - h * 0.1);
          c.lineTo(x + b, y + h * 0.2);
          c.lineTo(x + b * 0.4, y + h * 0.2);
          c.stroke();
        }
      }
    }
    c.globalAlpha = 1;
  },

  /** A lap: the car on the circuit, and its trace below, filtered as the cursor passes */
  lap(c, accent, tl, t, y0, y1) {
    const h = y1 - y0,
      u = (t * 0.085) % 1,
      S = h / 190;
    const at = (q: number): [number, number] => {
      const a = q * Math.PI * 2;
      const r =
        0.94 + 0.24 * Math.sin(2 * a + 0.5) + 0.26 * Math.sin(3 * a + 1.2) + 0.08 * Math.cos(5 * a);
      return [W / 2 + Math.cos(a) * r * 112, y0 + 66 * S + Math.sin(a) * r * 44 * S];
    };
    const line = (a: number, b: number) => {
      c.beginPath();
      for (let i = 0; i <= 90; i++) c.lineTo(...at(a + ((b - a) * i) / 90));
      c.stroke();
    };
    c.strokeStyle = LIT(0.16);
    c.lineWidth = 11;
    line(0, 1);
    c.strokeStyle = SCREEN;
    c.lineWidth = 8;
    line(0, 1);
    c.strokeStyle = rgba(accent, 0.3);
    c.lineWidth = 2;
    line(0, 1);
    for (let i = 0; i < 12; i++) {
      c.strokeStyle = rgba(accent, i / 12);
      c.lineWidth = 3.5;
      line(u - 0.2 + (i * 0.2) / 12, u - 0.2 + ((i + 1) * 0.2) / 12);
    }
    const [x, y] = at(u);
    c.fillStyle = '#fff';
    dot(c, x, y, 5);
    const [sx, sy] = at(0);
    c.fillStyle = LIT(0.8);
    for (let i = 0; i < 4; i++) c.fillRect(sx - 6 + i * 3, sy - 6 + (i % 2) * 6, 3, 6);
    // the trace
    const ty = y1 - 30 * S,
      x0 = 26,
      w = W - 52,
      grow = easeInOut(prog(tl, 0.1, 1.3));
    const v = (q: number) =>
      Math.sin(q * 12.6) * 0.5 + Math.sin(q * 25.1 + 1) * 0.28 + Math.sin(q * 37.7 + 2) * 0.2;
    const noise = (q: number) => Math.sin(q * 911) * 0.5 + Math.sin(q * 1733 + 2) * 0.45;
    c.lineWidth = 1.2;
    c.strokeStyle = LIT(0.42);
    c.beginPath();
    for (let q = u; q <= grow; q += 0.004)
      c.lineTo(x0 + q * w, ty - (v(q) + noise(q) * 0.75) * 15 * S);
    c.stroke();
    c.lineWidth = 2.4;
    c.strokeStyle = accent;
    c.beginPath();
    for (let q = 0; q <= Math.min(u, grow); q += 0.008) c.lineTo(x0 + q * w, ty - v(q) * 15 * S);
    c.stroke();
    c.strokeStyle = LIT(0.8);
    c.lineWidth = 1.2;
    c.beginPath();
    c.moveTo(x0 + u * w, ty - 22 * S);
    c.lineTo(x0 + u * w, ty + 22 * S);
    c.stroke();
  },

  /** Job postings read line by line on the left, then filed along the stages of the board */
  pipeline(c, accent, tl, t, y0, y1) {
    const pad = 24,
      n = 4,
      gw = 12,
      w = (W - pad * 2 - gw * (n - 1)) / n,
      top = y0 + 18,
      bot = y1 - 18;
    const shown = easeOut(prog(tl, 0.1, 1));
    const doc = (x: number, y: number, lit: number, seed: number) => {
      const dh = 46;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + w - 24, y);
      c.lineTo(x + w - 14, y + 10);
      c.lineTo(x + w - 14, y + dh);
      c.lineTo(x, y + dh);
      c.closePath();
      c.fillStyle = '#0c0e1c';
      c.fill();
      c.strokeStyle = rgba(accent, 0.45 + 0.55 * (lit > 0 && lit < 1 ? 1 : 0));
      c.lineWidth = 1.5;
      c.stroke();
      for (let i = 0; i < 4; i++) {
        const len = (w - 32) * (0.5 + 0.5 * Math.abs(Math.sin(seed * 3.7 + i * 2.1)));
        c.fillStyle = lit > (i + 0.5) / 4 ? accent : LIT(0.25);
        c.fillRect(x + 8, y + 10 + i * 9, len, 3);
      }
      if (lit > 0 && lit < 1) {
        c.fillStyle = '#fff';
        c.fillRect(x - 4, y + 4 + lit * (dh - 8), w - 6, 1.5);
      }
    };
    for (let i = 0; i < n; i++) {
      const x = pad + i * (w + gw);
      c.strokeStyle = LIT(0.16);
      c.lineWidth = 1.2;
      c.strokeRect(x, top, w, bot - top);
      c.fillStyle = rgba(accent, 0.35 + 0.2 * i);
      c.fillRect(x, top, w * shown, 3);
    }
    // what is already on the board
    c.globalAlpha *= shown;
    const slot = (i: number, j: number): [number, number] => [
      pad + i * (w + gw) + 7,
      top + 14 + j * 56,
    ];
    const rows = Math.floor((bot - top - 14) / 56);
    for (let i = 1; i < n; i++)
      for (let j = 1; j < Math.min(rows, 4 - i + 1); j++) doc(...slot(i, j), 1, i * 5 + j);
    for (let j = 1; j < rows; j++) doc(...slot(0, j), 0, j + 11);
    // one is read, then moves along
    const beat = (t % 7) / 7,
      round = Math.floor(t / 7);
    const read = prog(beat, 0.05, 0.35);
    const pos = [0.42, 0.6, 0.78].reduce((s, a) => s + easeInOut(prog(beat, a, a + 0.09)), 0);
    const [x, y] = slot(0, 0);
    c.globalAlpha *= 1 - prog(beat, 0.94, 1);
    doc(x + pos * (w + gw), y, read, round);
  },

  /** The team's site: a window with the car running in it */
  site(c, accent, tl, t, y0, y1) {
    const x = 34,
      y = y0 + 16,
      w = W - 68,
      h = y1 - y0 - 32;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + w - 14, y);
    c.lineTo(x + w, y + 14);
    c.lineTo(x + w, y + h);
    c.lineTo(x + 14, y + h);
    c.lineTo(x, y + h - 14);
    c.closePath();
    c.fillStyle = '#0a0b16';
    c.fill();
    c.strokeStyle = rgba(accent, 0.8);
    c.lineWidth = 1.8;
    c.stroke();
    c.save();
    c.clip();
    c.fillStyle = LIT(0.1);
    c.fillRect(x, y, w, 20);
    c.fillStyle = accent;
    for (let i = 0; i < 3; i++) c.fillRect(x + 12 + i * 10, y + 8, 5, 5);
    c.fillStyle = LIT(0.22);
    c.fillRect(x + 52, y + 7, w - 100, 7);
    // the page's hero: the car at speed
    const S = Math.min(1.25, (h - 58) / 82);
    const gy = y + h - 34;
    const enter = 1 - easeOut(prog(tl, 0.1, 1.3));
    c.strokeStyle = LIT(0.3);
    c.lineWidth = 1.4;
    c.beginPath();
    for (let i = 0; i < 9; i++) {
      const s = 1 + (i % 3) * 0.6;
      const lx = x + w - ((((t * 130 * s + i * 97) % (w + 80)) + w + 80) % (w + 80)) + 40;
      const ly = y + 34 + i * ((gy - y - 40) / 9);
      c.moveTo(lx, ly);
      c.lineTo(lx + 22 * s, ly);
    }
    c.moveTo(x, gy + 1);
    c.lineTo(x + w, gy + 1);
    c.stroke();
    c.save();
    c.translate(W / 2 - 100 * S + enter * 260, gy - 67 * S + Math.sin(t * 17) * 0.5);
    c.scale(S, S);
    c.strokeStyle = accent;
    c.lineWidth = 2.6;
    c.stroke(new Path2D(CAR));
    for (const [wx, wy, r] of WHEELS) {
      c.fillStyle = '#0a0b16';
      c.beginPath();
      c.arc(wx, wy, r, 0, 7);
      c.fill();
      c.strokeStyle = LIT(0.9);
      c.stroke();
      c.beginPath();
      for (let i = 0; i < 3; i++) {
        const a = -t * 14 + (i * Math.PI * 2) / 3;
        c.moveTo(wx, wy);
        c.lineTo(wx + Math.cos(a) * (r - 4), wy + Math.sin(a) * (r - 4));
      }
      c.stroke();
    }
    c.restore();
    c.fillStyle = LIT(0.2);
    for (let i = 0; i < 3; i++)
      c.fillRect(x + 22 + i * ((w - 30) / 3), gy + 12, (w - 30) / 3 - 14, 9);
    c.restore();
  },

  /** CAN high and CAN low, mirror images of each other, scrolling past */
  signal(c, accent, tl, t, y0, y1) {
    const mid = (y0 + y1) / 2,
      end = W * easeInOut(prog(tl, 0.1, 1.3)),
      bit = 15;
    const level = (x: number) =>
      Math.abs(Math.sin(Math.floor((x + t * 46) / bit) * 78.233) * 43758.5) % 1 > 0.5 ? 1 : 0;
    for (const side of [-1, 1]) {
      c.strokeStyle = side < 0 ? accent : LIT(0.7);
      c.lineWidth = 2.2;
      c.beginPath();
      for (let x = 0; x <= end; x++) c.lineTo(x, mid + side * (12 + level(x) * 34));
      c.stroke();
    }
  },
};

function dot(c: Ctx, x: number, y: number, r: number) {
  c.beginPath();
  c.arc(x, y, r, 0, 7);
  c.fill();
}

/** The point at u (0 … 1) along a polyline */
function along(pts: [number, number][], u: number): [number, number] {
  const len = pts.slice(1).map((p, i) => Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]));
  let d = u * len.reduce((a, b) => a + b, 0);
  for (let i = 0; i < len.length; i++) {
    if (d <= len[i])
      return [
        pts[i][0] + ((pts[i + 1][0] - pts[i][0]) * d) / len[i],
        pts[i][1] + ((pts[i + 1][1] - pts[i][1]) * d) / len[i],
      ];
    d -= len[i];
  }
  return pts[pts.length - 1];
}
