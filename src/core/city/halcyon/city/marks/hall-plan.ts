import type { P3 } from '../kit';

/** Measures that the Herald's tower, its portals and the hall behind them share, in metres from the tower's middle. */
export const PORTAL = {
  /** Half the clear width of an opening, where its arch springs, and the height of its crown. */
  half: 13.5,
  spring: 52,
  crown: 65.5,
  /** Front of the great frame, and the wall of the hall inside. */
  front: 73,
  /** Half the frame's width, and where the tower's own front begins again over it. */
  wide: 24,
  top: 108.5,
} as const;
export const ROOM = {
  /** The hall's wall, the foot of its dome, and the dome's height. */
  r: 50,
  foot: 74,
  rise: 40,
  /** The plaza's own level, on which the concourse lies. */
  floor: 1.65,
  /** The gallery's inner edge, level with the platform. */
  gallery: 42.5,
} as const;
/** Half the angle at the tower's middle that an opening takes out of the hall's wall. */
export const GAP = Math.PI / 12;
/** A point `r` metres from the hall's middle, at the angle `a` from +z towards +x. */
export const around = (r: number, y: number, a: number): P3 => [
  Math.sin(a) * r,
  y,
  Math.cos(a) * r,
];
