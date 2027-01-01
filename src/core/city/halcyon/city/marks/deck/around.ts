import { Kit } from '../../kit';
import { Rng } from '../../../engine/rng';
import { DECK } from './plan';
import { block, cornice } from '../../parts';
import { SKINS } from '../../skins';
import { duct, plant, waterTank } from '../../roof-things';
import { tube } from '../../form-parts';

/** The block that carries the deck, with a working roof: the flight in and out passes right over it. */
export function deckBuilding(k: Kit, r: Rng): void {
  const back = k.at(262, 0, 86);
  block(k, 40, 34, 0, 91, SKINS.titanium, 1, r);
  const y = cornice(
    k,
    40,
    34,
    91,
    [
      [0.5, 0.5],
      [0.7, 1],
    ],
    'brushedSteel',
  );
  k.flat('solid', -19, -16, 19, 16, y + 0.02, { surf: 'bitumen' });
  for (const [x, z, w, d] of [
    [0, 16.6, 40, 0.6],
    [0, -16.6, 40, 0.6],
    [19.6, 0, 0.6, 33],
    [-19.6, 0, 0.6, 33],
  ] as const) {
    k.box('brushedSteel', x, y, z, w, 1.2, d, { base: 0 });
  }
  plant(k, -10, y, -7, 7, 4, 2.6, 3);
  plant(k, 9, y, -10, 5, 3.4, 2.2, 2);
  duct(k, -6, -7, 9, -7, y, 0.5);
  duct(k, 9, -8, 9, 8, y, 0.5);
  waterTank(k, -14, y, 9, 2.2);
  k.box('mattTitanium', 12, y, 6, 5, 3.4, 4.4, { base: 0, drip: 0.2 });
  k.box('brushedSteel', 12, y + 3.4, 6, 5.5, 0.3, 4.9, {}, '');
  k.box('greenSteel', 9.46, y, 6, 0.1, 2.3, 1.1);
  k.box('darkSteel', 9.3, y + 2.5, 6, 0.4, 0.16, 0.6, { relief: 3 }, '', 'lamp');
  k.box('kerb', -2, y, 4, 9, 0.7, 5);
  for (let i = 0; i < 6; i++) {
    k.box('greenSteel', -6.4 + i * 1.76, y + 0.7, 4, 0.12, 0.16, 4.8, {});
  }
  k.flat('lamp', -6.4, 1.6, 2.4, 6.4, y + 0.74, { relief: 11 });
  for (let i = 0; i < 9; i++) {
    const x = r.range(-17, 17);
    const z = r.range(-15, 12);
    const h = r.range(1, 2.6);
    k.lathe(
      'galvanised',
      x,
      z,
      [
        [0.22, y],
        [0.22, y + h],
        [0.44, y + h + 0.05],
        [0.44, y + h + 0.4],
        [0.04, y + h + 0.6],
      ],
      10,
    );
  }
  k.box('hazard', -4, y, 14.6, 6, 0.1, 2.6);
  back();
}

/** What the workshop stands on: a titanium hall that spans Foundry Avenue like a city gate, resting on the block to the north and on a tower of its own to the south. Traffic passes beneath. */
export function deckGate(k: Kit, r: Rng): void {
  const X = 260;
  const W = 34;
  const Z0 = 101;
  const Z1 = 156;
  const y0 = 74.5;
  const y1 = DECK.at[1] - 2.55;
  const zc = (Z0 + Z1) / 2;
  const L = Z1 - Z0;
  block(k, W, L, y0, y1, SKINS.titanium, 1, r, false, X, zc);
  k.box('blackSteel', X, y0 - 1.3, zc, W + 1.6, 1.3, L + 1, { drip: 0.4 }, '');
  k.box('brushedSteel', X, y1 - 0.7, zc, W + 1.8, 1.1, L + 1.8, { drip: 0.3 }, '');
  k.flat('solid', X - W / 2, 134, X + W / 2, Z1, y1 + 0.42, { surf: 'bitumen' });
  // its own tower on the far pavement, from the ground up to the roof beside the workshop
  block(k, W + 4, 27, 0, y1 + 2, SKINS.titanium, 1, r, false, X, 166);
  const top = cornice(
    k,
    W + 4,
    27,
    y1 + 2,
    [
      [0.5, 0.5],
      [0.8, 1.1],
    ],
    'brushedSteel',
    0,
    X,
    166,
  );
  k.flat('solid', X - W / 2 - 1, 153.6, X + W / 2 + 1, 178.4, top + 0.02, { surf: 'bitumen' });
  waterTank(k, X + 9, top, 170, 2.6);
  plant(k, X - 8, top, 169, 7, 4, 2.4, 2);
  duct(k, X - 8, 166, X + 2, 166, top, 0.5);
  k.box('mattTitanium', X - 2, top, 158, 6, 3.2, 4, { drip: 0.2, base: 0 });
  // steel arches carry the hall over the road; their feet stand on both pavements
  const arch = (u: number): [number, number] => {
    const a = Math.PI * u;
    return [y0 - 1.3 - 30 * (1 - Math.sin(a)) ** 1.25, 130 - Math.cos(a) * 21.5];
  };
  for (const x of [X - W / 2 + 1, X, X + W / 2 - 1]) {
    for (let i = 0; i < 18; i++) {
      const a = arch(i / 18);
      const b = arch((i + 1) / 18);
      tube(k, [x, a[0], a[1]], [x, b[0], b[1]], 0.75, 'blackSteel', 7);
      if (i > 0) tube(k, [x, a[0], a[1]], [x, y0 - 1.3, a[1]], 0.26, 'heatTitanium', 5);
    }
    for (const z of [108.5, 151.5]) {
      k.box('brushedSteel', x, 0, z, 3.4, 44, 3, { base: 0, drip: 0.5 });
    }
  }
  for (let i = 0; i < 7; i++) {
    k.box('darkSteel', X, y0 - 1.5, 113 + i * 5.7, W - 6, 0.16, 0.5, { relief: 1 }, '', 'lamp');
  }
  for (const e of [-1, 1]) {
    for (const z of [Z0 + 34, Z1 - 1]) {
      k.box('brushedSteel', X + e * (W / 2), y1 + 0.3, z + (z > 150 ? -10 : 10), 0.5, 1.2, 20, {
        base: 0,
      });
    }
  }
}
