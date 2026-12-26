import type { Measure } from './lockup';

/** The face of the name, with its widest letters. */
export const face = (size: number): string =>
  `900 expanded ${size}px 'Archivo Variable', 'Arial Black', sans-serif`;

export const measureWith =
  (pen: CanvasRenderingContext2D): Measure =>
  (word) => {
    pen.font = face(100);
    const m = pen.measureText(word);
    return { width: m.width, cap: m.actualBoundingBoxAscent };
  };
