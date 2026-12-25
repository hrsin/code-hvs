import type { Kit } from './kit';
import type { Rng } from '../engine/rng';
import type { Lod } from './facade';

/** Everyday clutter for roofs seen from above: stair heads, plant, tanks, vents, a lit skylight. Cheap enough for hundreds. */
export function roofKit(
  k: Kit,
  w: number,
  d: number,
  y: number,
  rng: Rng,
  lod: Lod,
  x = 0,
  z = 0,
): void {
  y += 0.06; // clear of the cornice's own top face, or the two flicker
  k.flat('solid', x - w / 2, z - d / 2, x + w / 2, z + d / 2, y, {
    surf: 'bitumen',
    ao: [0.85, 0.85],
  });
  const X = () => x + rng.range(-0.36, 0.36) * w;
  const Z = () => z + rng.range(-0.36, 0.36) * d;
  const full = lod < 2;
  k.box('concrete', x + w * 0.2, y, z - d * 0.22, w * 0.24, 4.2, d * 0.2, { base: 0 });
  k.box('darkSteel', x + w * 0.2, y + 4.2, z - d * 0.22, w * 0.12, 1.6, d * 0.1, {});
  for (let i = 0; i < (full ? 9 : 3); i++) {
    k.box(
      rng.pick(['galvanised', 'concrete', 'darkSteel', 'brickBrown'] as const),
      X(),
      y,
      Z(),
      rng.range(1.6, 5),
      rng.range(1.1, 3),
      rng.range(1.6, 5),
      { base: 0 },
    );
  }
  if (!full) return;
  for (let i = 0; i < 2; i++) {
    const a = X();
    const b = Z();
    const r = rng.range(1.6, 2.4);
    k.box('darkSteel', a, y, b, r * 1.5, 2.6, r * 1.5, {}, 'tb');
    k.lathe(
      i ? 'timber' : 'galvanised',
      a,
      b,
      [
        [r, y + 2.6],
        [r, y + 2.6 + r * 2],
        [r * 0.5, y + 2.6 + r * 2.5],
        [0.05, y + 2.6 + r * 2.7],
      ],
      12,
    );
  }
  for (let i = 0; i < 5; i++) {
    const a = X();
    const b = Z();
    const h = rng.range(1, 2.4);
    k.lathe(
      'galvanised',
      a,
      b,
      [
        [0.3, y],
        [0.3, y + h],
        [0.6, y + h],
        [0.6, y + h + 0.5],
        [0.05, y + h + 0.8],
      ],
      7,
    );
  }
  const a = x - w * 0.22;
  const b = z + d * 0.18;
  k.box('kerb', a, y, b, 6, 0.8, 3.4);
  k.flat('lamp', a - 2.7, b - 1.4, a + 2.7, b + 1.4, y + 0.83, { relief: 4 });
  for (let i = 0; i < 5; i++) {
    k.box('greenSteel', a - 2.7 + i * 1.35, y + 0.8, b, 0.14, 0.14, 3, {});
  }
}
