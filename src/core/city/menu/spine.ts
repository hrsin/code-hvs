// The menu's glass: one outline that is a strip down the window's right edge, the tab on it, and the open panel. It
// only ever changes by its numbers, so the tab can run along the strip and then spill into the panel.

export interface Shape {
  /** the middle of the tab, px from the top, and half its height */
  y: number;
  h: number;
  /** how far it stands out from the strip */
  d: number;
  /** the radius where it leaves the strip, and of its own corners */
  r: number;
  R: number;
}
export interface Frame {
  w: number;
  h: number;
  /** a phone, held upright: less room on every side */
  small: boolean;
}

/** The strip's width. */
export const strip = (f: Frame): number => (f.small ? 7 : 14);

/** At rest: a tab, half way down; on a phone above the section's card. */
export const shut = (f: Frame): Shape =>
  f.small
    ? { y: f.h * 0.3, h: 48, d: 25, r: 12, R: 11 }
    : { y: f.h / 2, h: 52, d: 34, r: 18, R: 16 };

/** Pointed at: the tab leans out. */
export const keen = (f: Frame): Shape => {
  const s = shut(f);
  return { ...s, h: s.h + 6, d: s.d + (f.small ? 3 : 8) };
};

/** Open: the panel. */
export const wide = (f: Frame): Shape => ({
  y: f.h / 2,
  h: f.h / 2 - (f.small ? 7 : 16),
  d: Math.min(700, f.w - strip(f) - (f.small ? 7 : 16)),
  r: f.small ? 7 : 14,
  R: f.small ? 20 : 26,
});

const n = (v: number) => Math.round(v * 10) / 10;

/** The outline's free edge, top to bottom, in a box `w` wide whose right side is the window's edge. */
export function edge(s: Shape, f: Frame, w: number): string {
  const S = strip(f);
  const x = (from: number) => n(w - from);
  const r = Math.min(s.r, s.d / 2);
  const R = Math.min(s.R, s.d / 2, s.h);
  const out = S + s.d;
  const top = n(s.y - s.h);
  const end = n(s.y + s.h);
  return (
    `M${x(S)} 0L${x(S)} ${n(top - r)}Q${x(S)} ${top} ${x(S + r)} ${top}` +
    `L${x(out - R)} ${top}Q${x(out)} ${top} ${x(out)} ${n(top + R)}` +
    `L${x(out)} ${n(end - R)}Q${x(out)} ${end} ${x(out - R)} ${end}` +
    `L${x(S + r)} ${end}Q${x(S)} ${end} ${x(S)} ${n(end + r)}L${x(S)} ${f.h}`
  );
}

/** The whole piece of glass: its free edge, closed along the window's. */
export const glass = (s: Shape, f: Frame, w: number): string =>
  `${edge(s, f, w)}L${n(w)} ${f.h}L${n(w)} 0Z`;
