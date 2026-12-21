// Builds a matrix key for a pill of w × h: the label set to fit (capitals, one or two lines), cut into a dot grid on
// the original's ratio of a 6 px pitch to 46 px letters, and the rain's cells with their seeded speeds.
import { seeded } from './math';
import { sdKey, type Key } from './key';

/** below this a one-line label has too few dots per letter to read, so a label with a space takes two lines */
const MIN_ONE_LINE = 23;

/**
 * How the label is set: in capitals (as the original's DEPLOY; small letters are too few dots tall to read), as
 * large as the original's 46 px allows and small enough to fit the pill's straight part. A long label is split
 * into two balanced lines when that sets it larger.
 */
export function fitLabel(
  c: Pick<CanvasRenderingContext2D, 'font' | 'measureText'>,
  label: string,
  family: string,
  w: number,
  h: number,
): { lines: string[]; size: number } {
  c.font = `700 100px ${family}`;
  const per = (s: string) => c.measureText(s).width / 100 || 1;
  const room = w - h * 0.9;
  const text = label.toUpperCase();
  const one = { lines: [text], size: Math.min((46 * h) / 96, room / per(text)) };
  const words = text.split(' ');
  if (one.size >= MIN_ONE_LINE || words.length < 2) return one;
  // the most even split: its longer line is the shortest
  let lines = [text];
  let widest = Infinity;
  for (let i = 1; i < words.length; i++) {
    const split = [words.slice(0, i).join(' '), words.slice(i).join(' ')];
    const wide = Math.max(...split.map(per));
    if (wide < widest) [lines, widest] = [split, wide];
  }
  const size = Math.min(h * 0.34, room / widest);
  return size > one.size ? { lines, size } : one;
}

/** lit when the label covers the dot's middle or most of a small cross round it: strokes stay unbroken */
function covered(
  alpha: Uint8ClampedArray,
  ow: number,
  oh: number,
  x: number,
  y: number,
  r: number,
) {
  let hits = 0;
  for (const [dx, dy] of [
    [0, 0],
    [r, 0],
    [-r, 0],
    [0, r],
    [0, -r],
  ] as const) {
    const px = Math.min(ow - 1, Math.max(0, Math.floor(x + dx)));
    const py = Math.min(oh - 1, Math.max(0, Math.floor(y + dy)));
    if (alpha[(py * ow + px) * 4 + 3]! > 90) hits += dx === 0 && dy === 0 ? 3 : 1;
  }
  return hits >= 3;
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
  const set = m ? fitLabel(m, label, family, w, h) : { lines: [label], size: 46 * k };
  const { size, lines } = set;
  // the original's ratio: a 6 px pitch for 46 px letters, so a capital is about five dots tall at any size
  const pitch = Math.max(2.2, (size * 6) / 46);
  const K: Key = { x, y, w, h, k, font: family, pitch, dots: [], cells: [] };
  let alpha: Uint8ClampedArray | null = null;
  if (m) {
    m.fillStyle = '#fff';
    m.font = `700 ${size}px ${family}`;
    m.textAlign = 'center';
    m.textBaseline = 'middle';
    const lead = size * 1.15;
    lines.forEach((line, i) =>
      m.fillText(line, w / 2, h / 2 + (i - (lines.length - 1) / 2) * lead + size * 0.04),
    );
    alpha = m.getImageData(0, 0, o.width, o.height).data;
  }
  // the grid is centred, so a label sits evenly in it
  const edge = (pitch * 4) / 6;
  const x0 = (w % pitch) / 2 + pitch / 2;
  const y0 = (h % pitch) / 2 + pitch / 2;
  for (let dy = y0; dy < h; dy += pitch) {
    for (let dx = x0; dx < w; dx += pitch) {
      if (sdKey(K, x + dx, y + dy) > -edge) continue;
      const lit = !!alpha && covered(alpha, o.width, o.height, dx, dy, pitch * 0.3);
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
