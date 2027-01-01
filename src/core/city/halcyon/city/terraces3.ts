import type { Design } from './design-parts';
import { SKINS } from './skins';
import { block, cornice } from './parts';
import { awning, garden, tube, washing } from './form-parts';
import { AWNING, dress, eaves, tank } from './terrace-parts';
import { cap, roundRect } from './outlines';
import type { P3 } from './kit';
import { roofKit } from './roof-kit';

/** 23. Tapering tenement with zigzag stairs down its front and water tanks above. */
export const tenement: Design = (k, p) => {
  const H = p.h;
  const S = p.skin;
  const n = 5;
  const h = H / n;
  let y = 0;
  for (let i = 0; i < n; i++) {
    const w = p.w * (0.94 - i * 0.12);
    const d = p.d * (0.94 - i * 0.12);
    block(k, w, d, y, y + h, i % 2 ? SKINS.titanium : S, p.lod, p.rng);
    dress(k, p, w, d, y, y + h, 0.2);
    const e = cornice(
      k,
      w,
      d,
      y + h,
      [
        [0.8, 0.9],
        [0.5, 0.4],
      ],
      S.trim,
    );
    if (p.lod < 2 || i === n - 1) roofKit(k, w, d, e, p.rng, 2);
    if (p.lod < 2) {
      const z = d / 2;
      const x = w * 0.3;
      const fl = h / 5;
      for (let j = 0; j < 5; j++) {
        const Y = y + j * fl;
        const s = j % 2 ? 1 : -1;
        k.box('darkSteel', x, Y + fl - 0.3, z + 1.3, 11, 0.3, 2.4, {}, '');
        tube(
          k,
          [x - 4.6 * s, Y + 0.2, z + 1.6],
          [x + 4.6 * s, Y + fl - 0.2, z + 1.6],
          0.3,
          'darkSteel',
          4,
        );
        k.box('darkSteel', x, Y + fl + 0.8, z + 2.4, 11, 0.12, 0.12, {}, '');
      }
    }
    y = y + h;
  }
  const t = p.w * 0.34;
  tank(k, p, -t * 0.4, H + 1.4, 0, 4.4);
  tank(k, p, t * 0.42, H + 1.4, t * 0.2, 3.4);
  k.box(S.wall, 0, H + 1.4, -t * 0.4, 7, 6, 5);
  return H + 20;
};

/** 24. A broad market podium under awnings, with four thin towers of homes on top. */
export const market: Design = (k, p) => {
  const w = p.w * 1.12;
  const d = p.d * 1.12;
  const b = 24;
  const H = p.h;
  const kit = [p.skin, SKINS.sky, SKINS.champagne, SKINS.jade];
  const q = p.w * 0.27;
  block(
    k,
    w,
    d,
    0,
    b,
    {
      ...p.skin,
      bay: 7,
      floor: 12,
      winH: 0.72,
      lit: 3,
      wall: 'champagneAluminium',
      pier: 'tealGlass',
    },
    p.lod,
    p.rng,
  );
  const y = cornice(
    k,
    w,
    d,
    b,
    [
      [0.8, 0.8],
      [1, 1.8],
    ],
    'champagneAluminium',
  );
  k.flat('solid', -w / 2, -d / 2, w / 2, d / 2, y + 0.03, { surf: 'pavers' });
  for (let f = 0; f < 4; f++) {
    const back = k.at(0, 0, 0, (f * Math.PI) / 2);
    const a = f % 2 ? d : w;
    const z = (f % 2 ? w : d) / 2;
    for (let i = 0; i < (p.lod === 2 ? 3 : 7); i++) {
      const m = p.lod === 2 ? 3 : 7;
      awning(k, ((i + 0.5) / m - 0.5) * a * 0.92, 9, z, (a / m) * 0.84, 5, AWNING[(i + f) % 4]!);
    }
    back();
  }
  [
    [-1, 1, 1],
    [1, 1, 0.82],
    [1, -1, 0.94],
    [-1, -1, 0.7],
  ].forEach(([a, c, t], i) => {
    const x = a! * p.w * 0.29;
    const z = c! * p.d * 0.29;
    const top = H * t!;
    const S = kit[i]!;
    block(k, q, q, y, top, S, p.lod, p.rng, false, x, z);
    dress(k, { ...p, skin: S }, q, q, y, top, 0.4, x, z);
    const e = cornice(
      k,
      q,
      q,
      top,
      [
        [0.8, 0.8],
        [0.8, 1.6],
      ],
      S.trim,
      0,
      x,
      z,
    );
    const back = k.at(x, 0, z);
    if (i % 2) {
      eaves(k, q * 0.9, q * 0.9, e, 7, 2, 'copper');
    } else {
      cap(k, roundRect(q, q, 1, 1), e + 0.04, 'pavers');
      garden(k, 0, e, 0, q * 0.8, q * 0.8, 0.8, p.lod, p.rng, 2);
      tank(k, p, 0, e + 0.8, 0, 2.4);
    }
    back();
  });
  garden(k, 0, y, 0, p.w * 0.2, p.d * 0.9, 0.8, p.lod, p.rng, 5);
  for (const t of [0.34, 0.56]) {
    const A: P3 = [-p.w * 0.29, H * t, p.d * 0.29];
    const B: P3 = [p.w * 0.29, H * t, p.d * 0.29];
    k.box('timber', 0, H * t, p.d * 0.29, p.w * 0.34, 1, 4, {}, '');
    if (p.lod < 2) {
      washing(k, [A[0] + q / 2, A[1] + 12, A[2]], [B[0] - q / 2, B[1] + 14, B[2]], p.rng);
    }
  }
  return H + 8;
};
