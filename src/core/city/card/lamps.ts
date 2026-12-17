// The key figure on a home card, in round lamps: five by seven for each character, like the sign on the tower.

const GLYPHS: Record<string, string> = {
  '0': '01110 10001 10001 10001 10001 10001 01110',
  '1': '00100 01100 00100 00100 00100 00100 01110',
  '2': '01110 10001 00001 00010 00100 01000 11111',
  '3': '11110 00001 00001 01110 00001 00001 11110',
  '4': '00010 00110 01010 10010 11111 00010 00010',
  '5': '11111 10000 11110 00001 00001 10001 01110',
  '6': '00110 01000 10000 11110 10001 10001 01110',
  '7': '11111 00001 00010 00100 01000 01000 01000',
  '8': '01110 10001 10001 01110 10001 10001 01110',
  '9': '01110 10001 10001 01111 00001 00010 01100',
  x: '00000 00000 10001 01010 00100 01010 10001',
  '+': '00000 00100 00100 11111 00100 00100 00000',
  '%': '11000 11001 00010 00100 01000 10011 00011',
  '.': '00000 00000 00000 00000 00000 01100 01100',
  ',': '00000 00000 00000 00000 01100 00100 01000',
  '-': '00000 00000 00000 11111 00000 00000 00000',
  '<': '00010 00100 01000 10000 01000 00100 00010',
  '>': '01000 00100 00010 00001 00010 00100 01000',
  k: '10000 10000 10010 10100 11000 10100 10010',
  M: '10001 11011 10101 10101 10001 10001 10001',
  ' ': '00000 00000 00000 00000 00000 00000 00000',
};

/** Where a figure's lamps are, centred on 0, 0: `x` in lamps, sometimes halves; `y` from -3 to 3. */
export interface Lamp {
  x: number;
  y: number;
}

/** A figure's width in lamps. */
export const span = (figure: string): number => Math.max(0, [...figure].length * 6 - 1);

/** The lamps lit for a figure, or null if it has a character there is no drawing for. */
export function lamps(figure: string): Lamp[] | null {
  const letters = [...figure];
  if (letters.some((c) => !GLYPHS[c])) return null;
  const left = (span(figure) - 1) / 2;
  return letters.flatMap((c, k) =>
    GLYPHS[c]!.split(' ').flatMap((row, y) =>
      [...row].flatMap((on, i) => (on === '1' ? [{ x: k * 6 + i - left, y: y - 3 }] : [])),
    ),
  );
}

/** Every lamp needed to show any of the figures, each with the figures it is lit for. */
export function board(figures: string[]): (Lamp & { lit: number[] })[] {
  const all = new Map<string, Lamp & { lit: number[] }>();
  figures.forEach((figure, n) => {
    for (const { x, y } of lamps(figure) ?? []) {
      const key = `${x},${y}`;
      const lamp = all.get(key) ?? { x, y, lit: [] };
      lamp.lit.push(n);
      all.set(key, lamp);
    }
  });
  return [...all.values()];
}
