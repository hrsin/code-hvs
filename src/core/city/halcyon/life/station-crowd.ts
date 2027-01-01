import { ROOM } from '../city/marks/hall-plan';
import { HALL } from '../city/metro-plan';
import { PLATFORM, Y } from '../city/metro-station';
import type { Rng } from '../engine/rng';
import { type Loop, nest, type Stander } from './walks';

/** The hall in the Herald's tower: who waits on its round platform, looks down from the gallery, or crosses the concourse. */
export function station(rng: Rng): [Loop[], Stander[]] {
  const at = HALL.z;
  const deck = Y + PLATFORM;
  const edge = [-1, 1].flatMap((s) =>
    Array.from({ length: 13 }, (_, i): Stander => {
      const a = s * (Math.PI / 2 + (i - 6) * 0.085 + rng.range(-0.02, 0.02));
      const r = HALL.ring - 2.9 - rng.range(0, 1.4);
      return {
        x: Math.sin(a) * r,
        z: at + Math.cos(a) * r,
        y: deck,
        face: a + rng.range(-0.5, 0.5),
      };
    }),
  );
  const rail = Array.from({ length: 26 }, (_, i): Stander => {
    const a = (i % 2 ? 1 : -1) * (Math.PI / 2 + (i - 12.5) * 0.08);
    const r = ROOM.gallery + 1.1;
    return { x: Math.sin(a) * r, z: at + Math.cos(a) * r, y: deck, face: a + Math.PI };
  });
  const loops = [-1, 1].flatMap((s) => [
    ...nest(s * 11, at - 20, s * 11, at + 20, deck, [[1.2, 9]]),
    ...nest(s * 26.5, at - 24, s * 26.5, at + 24, ROOM.floor, [[1.3, 12]]),
    ...nest(s * 10.1, at - 30, s * 10.1, at + 30, ROOM.floor, [[1.5, 14]]),
    ...nest(s * 6.5, at + 34, s * 6.5, at + 66, ROOM.floor, [[1.2, 8]]),
  ]);
  return [loops, [...edge, ...rail]];
}
