import { describe, expect, it } from 'vitest';
import { DESCENT, dotText, GAP, GLYPH_H, GLYPH_W, SPACE_W } from '@core/city/action/matrix/dotfont';

const shape = (ch: string) =>
  dotText(ch)
    .dots.map(([c, r]) => `${c},${r}`)
    .sort()
    .join(' ');

describe('dot font', () => {
  it('draws a letter the same wherever it stands', () => {
    const alone = shape('S');
    for (const word of ['PROJECTS', 'SKILLS']) {
      const { dots } = dotText(word);
      [...word].forEach((ch, i) => {
        if (ch !== 'S') return;
        const x0 = i * (GLYPH_W + GAP);
        const mine = dots
          .filter(([c]) => c >= x0 && c < x0 + GLYPH_W)
          .map(([c, r]) => `${c - x0},${r}`)
          .sort()
          .join(' ');
        expect(mine).toBe(alone);
      });
    }
  });
  it('keeps letters apart by an empty column', () => {
    const { dots, cols } = dotText('IL');
    expect(cols).toBe(2 * GLYPH_W + GAP);
    expect(dots.some(([c]) => c === GLYPH_W)).toBe(false);
  });
  it('sets every letter and digit inside its 5 × 7 cell, O and D apart', () => {
    for (const ch of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789') {
      const { dots, cols } = dotText(ch);
      expect(cols).toBe(GLYPH_W);
      expect(dots.length).toBeGreaterThan(4);
      expect(dots.every(([c, r]) => c < GLYPH_W && r < GLYPH_H)).toBe(true);
    }
    expect(shape('O')).not.toBe(shape('D'));
  });
  it('has its own small letters, tails below the line and the rest above it', () => {
    for (const ch of 'abcdefghijklmnopqrstuvwxyz') {
      const { dots, cols } = dotText(ch);
      expect(cols).toBe(GLYPH_W);
      expect(shape(ch)).not.toBe(shape(ch.toUpperCase()));
      const deepest = Math.max(...dots.map(([, r]) => r));
      expect(deepest).toBe('gjpqy'.includes(ch) ? GLYPH_H + DESCENT - 1 : GLYPH_H - 1);
    }
  });
  it('reads a space as a gap', () => {
    expect(dotText('A B').cols).toBe(2 * GLYPH_W + SPACE_W);
  });
});
