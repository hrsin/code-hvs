import { lineWidth } from '../../life/signs';
import type { SkillGroup } from '../../sections';

/** Metres across the visitor's view to the inner and the outer tips, from the trunk, and between two rows. */
const INNER = 47;

const OUTER = 91;

const ROW = 11.3;

const TOP = 374.2;

/** On a phone all signs hang in one pair of columns, or half of them would be outside its narrow picture. */
const SLIM = { across: 40, row: 9.4 } as const;

const LETTER = 3.7;

const WIDEST = 34;

const SMALL = 2.75;

/** Across, up and towards the visitor from the trunk's axis. */
export interface Tip {
  group: number;
  order: number;
  text: string;
  x: number;
  y: number;
  z: number;
}

/** Four tips to a row, the inner pair filled first; `slim`: only that pair, nearer the trunk. A category takes as many rows as it needs, so categories lie one under another like the storeys of the tree. */
export function tips(groups: readonly SkillGroup[], slim = false): Tip[] {
  const wide = slim ? 2 : 4;
  const step = slim ? SLIM.row : ROW;
  const out: Tip[] = [];
  let row = 0;
  groups.forEach((g, i) => {
    const first = row;
    g.items.forEach((text, k) => {
      const r = first + Math.floor(k / wide);
      const q = k % wide;
      const side = q % 2 ? 1 : -1;
      const far = q > 1;
      out.push({
        group: i,
        order: k,
        text,
        x: side * (far ? OUTER : slim ? SLIM.across : INNER),
        y: TOP - r * step + (far ? 2.2 : 0) + (side > 0 ? -1.1 : 1.1),
        z: far ? 15 : 25,
      });
    });
    row += Math.ceil(g.items.length / wide);
  });
  return out;
}

export interface Face {
  lines: string[];
  size: number;
  w: number;
  h: number;
}

/** One line of capitals if it fits at a good size, otherwise two, broken where they come out most equal. */
export function layout(text: string): Face {
  const t = text.toUpperCase();
  const one = Math.min(LETTER, WIDEST / lineWidth(t, 1));
  const words = t.split(' ');
  if (one > 2.85 || words.length < 2) {
    return { lines: [t], size: one, w: lineWidth(t, one) + 3.2, h: one + 2.1 };
  }
  let best: string[] = [t];
  let wide = 1e9;
  for (let i = 1; i < words.length; i++) {
    const l = [words.slice(0, i).join(' '), words.slice(i).join(' ')];
    const w = Math.max(...l.map((v) => lineWidth(v, 1)));
    if (w < wide) {
      wide = w;
      best = l;
    }
  }
  return { lines: best, size: SMALL, w: wide * SMALL + 3, h: SMALL * 2 + 0.8 + 1.8 };
}
