/** A row of the name: its size in px, and where its first letter stands (`y` is the foot of the letters). */
export interface Row {
  word: string;
  size: number;
  x: number;
  y: number;
}
/** How wide a word is at 100px, and how high its capitals are. */
export type Measure = (word: string) => { width: number; cap: number };

/** The share of the page the letters may take, and of its height between two rows. */
export const TALL = 0.74;
export const GAP = 0.032;
/** A long first name is cut in two on a phone, or the whole would be small. */
const CUT = { over: 8, at: 5 };

/** The name in capitals, a word to a row; `tall`: for a phone. */
export const nameWords = (name: string, tall: boolean): string[] =>
  name
    .toUpperCase()
    .split(' ')
    .flatMap((word) =>
      tall && word.length > CUT.over ? [word.slice(0, CUT.at), word.slice(CUT.at)] : [word],
    );

/** The name in capitals, row under row in the middle of the page, each as wide as the page allows. */
export function lockup(name: string, w: number, h: number, measure: Measure): Row[] {
  const words = nameWords(name, w / h < 0.8);
  const wide = w - 2 * Math.max(18, w * 0.05);
  // beside a long word a short one stands larger: it may have more of the height
  const letters = words.map((word) => measure(word));
  const share = letters.map((m) => 1 / Math.max(1, m.width));
  const all = share.reduce((a, b) => a + b, 0);
  const rows = words.map((word, i) => {
    const { width, cap } = letters[i]!;
    const size = 100 * Math.min(wide / width, (h * TALL * (share[i]! / all)) / cap);
    return { word, size, x: (w - (width * size) / 100) / 2, cap: (cap * size) / 100 };
  });
  const gap = h * GAP;
  let y = (h - rows.reduce((a, r) => a + r.cap, gap * (rows.length - 1))) / 2 - h * 0.015;
  return rows.map(({ cap, ...r }) => {
    y += cap;
    const row = { ...r, y };
    y += gap;
    return row;
  });
}
