/** The font sizes that make lines of text fill a measure, from how wide each is at 100px; none over `maxSize`. */
export const fitLines = (widthsAt100: number[], measure: number, maxSize: number): number[] =>
  widthsAt100.map((w) => (w > 0 ? Math.min(maxSize, (measure / w) * 100) : 0));
