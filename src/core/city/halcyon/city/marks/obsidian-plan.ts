import type { P3 } from '../kit';

/** The black tower: middle of its plan, half its width at the room's storey, that storey's floor and height, where the crown starts, and the very top. The tallest ordinary tower stands 584 m. */
export const TOWER = {
  x: -323.5,
  z: -231,
  half: 19,
  floor: 468,
  storey: 6.7,
  roof: 554,
  top: 583.5,
} as const;

export const LEVEL = TOWER.floor + TOWER.storey / 2;

export const TURN = (0.62 * Math.PI) / 180;

export const M = 56;

/** Turned a little more with every floor. At the room it stands square to the compass, so that the room can have straight glass. */
export const turn = (y: number): number => (y - LEVEL) * TURN;

export const size = (y: number): number =>
  (y < LEVEL
    ? 1 -
      0.1 * Math.sin(Math.min(1, (LEVEL - y) / 300) * Math.PI) +
      0.42 * ((LEVEL - y) / LEVEL) ** 2.2
    : 1 - 0.42 * ((y - LEVEL) / (TOWER.top - LEVEL)) ** 1.25) * TOWER.half;

/** A square with soft corners. The higher `e`, the sharper they are. */
export const plan = (a: number, half: number, e: number): [number, number] => {
  const c = Math.cos(a);
  const s = Math.sin(a);
  const f = (v: number): number => Math.sign(v) * Math.abs(v) ** (2 / e) * half;
  return [f(c), f(s)];
};

export const at = (a: number, y: number, grow = 0): P3 => {
  const [x, z] = plan(a, size(y) + grow, 5.5);
  const t = turn(y);
  const c = Math.cos(t);
  const s = Math.sin(t);
  return [TOWER.x + x * c - z * s, y, TOWER.z + x * s + z * c];
};
