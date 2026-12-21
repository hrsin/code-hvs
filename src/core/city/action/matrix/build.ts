// Builds a matrix key exactly as the reference does: a 96 px tall pill, its label rendered once in Inter 600 at
// 46 px as an alpha mask, and a 6 px dot grid from 5 px in that lights wherever the mask covers the dot's centre.
// The only change is width: 360 px, the reference's, or wider for a label that would not fit.
import { seeded } from './math';
import { sdKey, type Key } from './key';

/** the reference's pill */
export const KEY_H = 96;
export const KEY_MIN_W = 360;
/** the label's size and the dot pitch, as the reference */
export const LABEL_PX = 46;
const PITCH = 6;
/** clear room at each end for a label wider than the reference's DEPLOY: the round end and a few dots */
const END = 64;
/** the reference pill's top on its 1080 stage; rain rows are hashed by that y, so glyphs match it */
const REF_TOP = 422;

/** The pill's width for a label this wide at 46 px. */
export const keyWidth = (labelW: number) => Math.max(KEY_MIN_W, Math.ceil(labelW + 2 * END));

/** Measures the label at 46 px. */
export function labelWidth(label: string, family: string): number {
  const c = document.createElement('canvas').getContext('2d');
  if (!c) return 0;
  c.font = `600 ${LABEL_PX}px ${family}`;
  return c.measureText(label).width;
}

/** the label as an alpha mask, rendered once in the face (the reference's `mask`) */
function mask(label: string, family: string, w: number, h: number) {
  const o = document.createElement('canvas');
  o.width = w;
  o.height = h;
  const x = o.getContext('2d', { willReadFrequently: true });
  if (!x) return null;
  x.fillStyle = '#fff';
  x.font = `600 ${LABEL_PX}px ${family}`;
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.fillText(label, w / 2, h / 2 + 2);
  return x.getImageData(0, 0, w, h).data;
}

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
  const MA = mask(label, family, w, h);
  const r = seeded(3);
  for (let dy = 5; dy < h; dy += PITCH)
    for (let dx = 5; dx < w; dx += PITCH) {
      if (sdKey(K, x + dx, y + dy) > -4) continue;
      r();
      r(); // two draws per dot keep the columns' seeds where the reference has them
      K.dots.push({ x: x + dx, y: y + dy, lit: !!MA && MA[(dy * w + dx) * 4 + 3]! > 100 });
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
