// Builds a matrix key in the reference's manner: a pill on a dot grid, 60 px tall, 200 px wide or wider for a long
// label. The grid is finer than the reference's (4 px, not 6), so the 5 × 7 letters are smaller; the dots shrink
// with it, and the rain and the decode are sized on their own (owner, 2026-12-21). One change: the label is set in a 5 × 7 dot font, one grid dot per font
// dot, instead of sampling Inter, which drew the same letter differently by where it fell on the grid (owner).
import { dotText, GLYPH_H } from './dotfont';
import { seeded } from './math';
import { sdKey, type Key } from './key';

/** the reference's pill */
export const KEY_H = 60;
export const KEY_MIN_W = 200;
/** the rain's face is loaded at the reference label's size; the dot pitch is the reference's */
export const LABEL_PX = 46;
const PITCH = 4;
/** clear room at each end of the label: the round end and a few dots */
const END = 30;
/** the reference pill's top on its 1080 stage; rain rows are hashed by that y, so glyphs match it */
const REF_TOP = 422;

/** The pill's width for a label this wide at 46 px. */
export const keyWidth = (labelW: number) => Math.max(KEY_MIN_W, Math.ceil(labelW + 2 * END));

/** The label's width on the grid, in px. */
export const labelWidth = (label: string) => dotText(label).cols * PITCH;

/**
 * Builds the dot grid and the rain cells for a pill of w × 96 whose top left is (x, y). `g` is the rain's unit:
 * a key shown at 0.6 passes 1 / 0.6, so its glyphs (and their columns, rows and fall) show at the reference's size.
 */
export function buildKey(
  label: string,
  family: string,
  x: number,
  y: number,
  w: number,
  g = 1,
): Key {
  const h = KEY_H;
  const K: Key = { x, y, w, h, k: 1, g, font: family, pitch: PITCH, dots: [], cells: [] };
  // the grid is laid from the label, so the label's middle is the pill's middle, to the pixel
  const text = dotText(label);
  const lx = w / 2 - ((text.cols - 1) * PITCH) / 2;
  const ly = h / 2 - ((GLYPH_H - 1) * PITCH) / 2;
  const ox = lx - Math.floor(lx / PITCH) * PITCH;
  const oy = ly - Math.floor(ly / PITCH) * PITCH;
  const lit = new Set(
    text.dots.map(
      ([c, rr]) =>
        `${Math.round((lx + c * PITCH - ox) / PITCH)},${Math.round((ly + rr * PITCH - oy) / PITCH)}`,
    ),
  );
  const r = seeded(3);
  for (let dy = oy; dy < h; dy += PITCH)
    for (let dx = ox; dx < w; dx += PITCH) {
      if (sdKey(K, x + dx, y + dy) > -4) continue;
      r();
      r(); // two draws per dot keep the columns' seeds where the reference has them
      K.dots.push({
        x: x + dx,
        y: y + dy,
        lit: lit.has(`${Math.round((dx - ox) / PITCH)},${Math.round((dy - oy) / PITCH)}`),
      });
    }
  let ci = 0;
  for (let cx = x - 60 * g; cx <= x + w + 60 * g; cx += 12 * g, ci++) {
    const sp = (260 + r() * 420) * g;
    const ph = r() * 600 * g;
    // the reference's rows start 48 px above the pill; only those that can show are kept
    for (let cy = y - 48 * g; cy <= y + h + 8 * g; cy += 13 * g)
      if (cy >= y - 8 * g)
        K.cells.push({ x: cx, y: cy, ci, row: Math.round((cy - y) / g + REF_TOP), sp, ph });
  }
  return K;
}
