import { Rng } from '../../engine/rng';
import type { Kit } from '../kit';
import { HALL } from '../metro-plan';
import { GAP, ROOM } from './hall-plan';
import { lamps, platform, sun } from './hall-platform';
import { BAY, bay, BAYS, dome, lintel, rib } from './hall-wall';

const { r: R, floor } = ROOM;

/**
 * The grand station: a round hall in the foot of the Herald's tower, under a dome of stars. Trains run in through the portals and
 * round a platform in its middle; below it lies the concourse, and a gallery runs round the wall. All of it is open to fly through.
 */
export function hall(k: Kit): void {
  const back = k.at(0, 0, HALL.z);
  const rng = new Rng(77);
  ground(k);
  for (const side of [0, Math.PI]) {
    for (let i = 0; i < BAYS; i++) bay(k, side + GAP + (i + 0.5) * BAY);
    for (let i = 0; i <= BAYS; i++) rib(k, side + GAP + i * BAY, i === 0 || i === BAYS);
    lintel(k, side);
  }
  dome(k, rng);
  platform(k, rng);
  lamps(k);
  back();
}

/** The concourse: black glass with a sun let into it. */
function ground(k: Kit): void {
  k.lathe(
    'smoked',
    0,
    0,
    [
      [R + 9, floor],
      [0.1, floor],
    ],
    48,
    { drip: 50, base: 50 },
  );
  sun(k, floor + 0.02, 12, 27, 24);
  sun(k, floor + 0.02, 30, 41, 48);
}
