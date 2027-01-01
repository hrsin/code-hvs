import type { Design } from './design-parts';
import { block, cornice } from './parts';
import { balconies, dress, eaves, square } from './terrace-parts';
import { roofKit } from './roof-kit';
import { loft, type Ring, windows } from './forms';
import { garden, washing } from './form-parts';

/** 21. H-shaped block with washing lines and gardens across its court. */
export const court: Design = (k, p) => {
  const S = p.skin;
  const H = p.h;
  const w = p.w * 0.32;
  const x = p.w * 0.34;
  const levels = 4;
  for (const [s, t] of [
    [-1, 1],
    [1, 0.9],
  ] as const) {
    block(k, w, p.d, 0, H * t, S, p.lod, p.rng, false, s * x);
    dress(k, p, w, p.d, 6, H * t, 0.3, s * x);
    const y = cornice(
      k,
      w,
      p.d,
      H * t,
      [
        [0.8, 0.7],
        [1.2, 1.7],
      ],
      S.trim,
      0,
      s * x,
    );
    roofKit(k, w, p.d, y, p.rng, p.lod, s * x);
    loft(
      k,
      [
        { y, pts: square(w * 0.6, p.d * 0.26, s * x, p.d * 0.3) },
        { y: y + 6, pts: square(w * 0.6, p.d * 0.26, s * x, p.d * 0.3) },
        { y: y + 12, pts: square(w * 0.1, p.d * 0.04, s * x, p.d * 0.3) },
      ],
      (_s, l) => ({ surf: l ? 'copper' : S.wall }),
    );
  }
  const gap = x * 2 - w;
  block(k, gap, p.d * 0.3, 0, H * 0.8, { ...S, winH: 0.62 }, p.lod, p.rng);
  garden(k, 0, H * 0.8, 0, gap, p.d * 0.3, 1, p.lod, p.rng, 3);
  for (let i = 1; i < levels; i++) {
    for (const e of [-1, 1]) {
      const y = H * 0.8 * (i / levels);
      const z = e * p.d * 0.3;
      k.box(S.trim, 0, y, z, gap, 1, p.d * 0.26, {}, '');
      garden(k, 0, y + 1, z, gap * 0.8, p.d * 0.16, 0.8, p.lod, p.rng, 2);
      if (p.lod < 2) {
        for (let j = 1; j < 5; j++) {
          washing(
            k,
            [-gap / 2, y + j * 11, z + e * j],
            [gap / 2, y + j * 11 + 1.5, z + e * j],
            p.rng,
          );
        }
      }
    }
  }
  return H + 12;
};

/** 22. Rose aluminium shaft with stacked bay windows under a tall copper crown of eaves. */
export const pagoda: Design = (k, p) => {
  const S = p.skin;
  const H = p.h;
  const w = p.w * 0.74;
  const body = H * 0.76;
  k.box('champagneAluminium', 0, 0, 0, w + 5, 8, w + 5, { base: 0 });
  block(k, w, w, 8, body, S, p.lod, p.rng);
  for (let f = 0; f < 4; f++) {
    const back = k.at(0, 0, 0, (f * Math.PI) / 2);
    for (const x of [-0.27, 0.27]) {
      const X = x * w;
      const bw = w * 0.2;
      const pts: [number, number][] = [
        [X - bw / 2, w / 2],
        [X - bw * 0.28, w / 2 + 3],
        [X + bw * 0.28, w / 2 + 3],
        [X + bw / 2, w / 2],
      ];
      const rings: Ring[] = [
        { y: 20, pts },
        { y: body - 8, pts },
      ];
      loft(
        k,
        rings,
        windows({ ...S, wall: S.trim, lit: 1.6 }, p.rng.next(), 0.6, p.lod),
        'strip',
        (j) => j === 3,
      );
      loft(
        k,
        [
          { y: body - 8, pts },
          {
            y: body - 2,
            pts: pts.map(
              ([a, z]) => [X + (a - X) * 0.2, w / 2 + (z - w / 2) * 0.1] as [number, number],
            ),
          },
        ],
        { surf: 'copper' },
        'solid',
        (j) => j === 3,
      );
      loft(
        k,
        [
          {
            y: 14,
            pts: pts.map(
              ([a, z]) => [X + (a - X) * 0.2, w / 2 + (z - w / 2) * 0.1] as [number, number],
            ),
          },
          { y: 20, pts },
        ],
        { surf: S.trim },
        'solid',
        (j) => j === 3,
      );
    }
    balconies(k, p, -w * 0.13, w * 0.13, 20, body, w / 2, 0.6);
    back();
  }
  let y = body;
  let q = w;
  for (let i = 0; i < 4; i++) {
    const h = H * 0.034;
    eaves(k, q, q, y, h, 4.4 - i * 0.6, i % 2 ? 'tealGlass' : 'copper');
    q *= 0.8;
    const h2 = H * 0.03;
    block(k, q, q, y + h * 0.7, y + h + h2, { ...S, winH: 0.7, lit: 2.2 }, p.lod, p.rng);
    y += h + h2;
  }
  eaves(k, q, q, y, H * 0.05, 3, 'copper');
  k.lathe(
    'brass',
    0,
    0,
    [
      [1.6, y + H * 0.045],
      [0.9, y + H * 0.07],
      [1.5, y + H * 0.075],
      [0.3, y + H * 0.1],
    ],
    10,
  );
  return y + H * 0.1;
};
