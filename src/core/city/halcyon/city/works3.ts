import type { Design } from './design-parts';
import { around } from './outlines';
import { lid, loft } from './forms';
import { face, port, tube } from './form-parts';
import { lift, riser } from './work-parts';
import { block, cornice } from './parts';
import { roofKit } from './roof-kit';
import type { P3 } from './kit';

/** 12. Shouldered tower split by a full-height slit of cold light, with one huge turbine set in its face. */
export const turbine: Design = (k, p) => {
  const S = p.skin;
  const H = p.h;
  const gap = p.w * 0.09;
  const half = (p.w - gap) / 2;
  const n = p.lod === 2 ? 16 : 28;
  k.box(S.wall, 0, 0, 0, p.w + 4, 16, p.d + 4, { base: 0 });
  for (const s of [-1, 1]) {
    const x = (s * (half + gap)) / 2;
    block(k, half, p.d, 16, H * 0.74, S, p.lod, p.rng, false, x);
    cornice(
      k,
      half,
      p.d,
      H * 0.74,
      [
        [1.6, 0.9],
        [1, 1.8],
      ],
      S.trim,
      0,
      x,
    );
    const q = half * 0.66;
    const x2 = s * (q / 2 + gap / 2);
    block(k, q, p.d * 0.8, H * 0.74 + 2.6, H * (s > 0 ? 1 : 0.93), S, p.lod, p.rng, false, x2);
    roofKit(
      k,
      q,
      p.d * 0.8,
      cornice(k, q, p.d * 0.8, H * (s > 0 ? 1 : 0.93), [[1.2, 0.8]], S.trim, 0, x2),
      p.rng,
      2,
      x2,
    );
  }
  k.box('darkSteel', 0, 16, 0, gap, H * 0.78, p.d * 0.72, { relief: 10 }, 'bt', 'lamp');
  for (const e of [0, Math.PI]) {
    const back = k.at(0, 0, 0, e);
    const r = p.w * 0.36;
    const y = H * 0.44;
    const z = p.d / 2;
    port(k, 0, y, z + 4.2, 5, r * 0.84, r, n, S.trim);
    port(k, 0, y, z + 2.6, 0, 0, r * 0.84, n, 'blackSteel');
    port(k, 0, y, z + 3.2, 0.6, r * 0.5, r * 0.56, n, 'heatTitanium');
    port(k, 0, y, z + 3.4, 0, 0, r * 0.14, n, 'blackSteel', 'lamp', 10);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const c = Math.cos(a);
      const s = Math.sin(a);
      const at = (R: number, o: number, Z: number): P3 => [c * R - s * o, y + s * R + c * o, z + Z];
      face(
        k,
        at(r * 0.15, -r * 0.03, 2.9),
        at(r * 0.82, -r * 0.1, 2.9),
        at(r * 0.82, r * 0.1, 4),
        at(r * 0.15, r * 0.03, 3.4),
        [0, 0, 1],
        { surf: 'galvanised' },
      );
    }
    back();
  }
  for (const x of [-0.46, -0.41, 0.44]) riser(k, x * p.w, p.d / 2 + 1.4, 0, H * 0.72, 0.9, 5);
  return H;
};

/** 16. A wedge whose broad side is one great moving screen, under angled blades. */
export const wedge: Design = (k, p) => {
  const S = p.skin;
  const H = p.h;
  const w = p.w;
  const d = p.d * 0.8;
  const pts: [number, number][] = [
    [-w / 2, d / 2],
    [w / 2, d / 2],
    [w * 0.2, -d / 2],
    [-w / 2, -d * 0.2],
  ];
  around(k, pts, 0, H, S, p);
  loft(
    k,
    [
      { y: H, pts },
      { y: H + 1.6, pts },
    ],
    { surf: S.trim },
  );
  lid(k, pts, H + 1.6, 'bitumen');
  const sw = w * 0.82;
  const sh = Math.min(H * 0.44, sw * 1.7);
  const y = H * 0.46;
  const z = d / 2 + 2.6;
  k.box('blackSteel', 0, y - 2, z - 1, sw + 4, sh + 4, 2.4, {}, '');
  k.wall('lamp', [-sw / 2, y, z + 0.35], [1, 0, 0], [0, 0, 1], sw, sh, {
    relief: 6 + Math.floor(p.rng.next() * 4),
    seedA: p.rng.int(0, 255),
  });
  for (const e of [-1, 1]) {
    for (const t of [0.1, 0.5, 0.9]) {
      tube(
        k,
        [e * sw * 0.45, y + sh * t, d / 2],
        [e * sw * 0.45, y + sh * t, z],
        0.6,
        'darkSteel',
        4,
      );
    }
  }
  for (let i = 0; i < 7; i++) {
    const x = (i / 6 - 0.5) * w * 0.94;
    const h = H * (0.05 + 0.11 * (i / 6));
    face(
      k,
      [x - 0.6, H, d / 2],
      [x + 0.6, H, d / 2],
      [x + 2.6, H + h, d * 0.2],
      [x + 1.4, H + h, d * 0.2],
      [0, 0.2, 1],
      { surf: 'blackSteel' },
    );
    face(
      k,
      [x, H, d / 2],
      [x, H, -d * 0.1],
      [x + 2, H + h * 0.4, -d * 0.1],
      [x + 2, H + h, d * 0.2],
      [1, 0, 0],
      { surf: 'galvanised' },
    );
    face(
      k,
      [x, H, d / 2],
      [x, H, -d * 0.1],
      [x + 2, H + h * 0.4, -d * 0.1],
      [x + 2, H + h, d * 0.2],
      [-1, 0, 0],
      { surf: 'galvanised' },
    );
  }
  // below the screen: a lit entrance slot, catwalks and pipes; round the corner a second, narrow screen
  for (const t of [0.12, 0.25, 0.38]) {
    k.box('galvanised', 0, H * t, d / 2 + 1.6, w * 1.04, 0.5, 3.2, {}, '');
    k.box('heatTitanium', 0, H * t + 1.4, d / 2 + 3, w * 1.04, 0.3, 0.3, {}, '');
    for (let i = 0; i < 6; i++) {
      tube(
        k,
        [(i / 5 - 0.5) * w, H * t - 5, d / 2],
        [(i / 5 - 0.5) * w, H * t, d / 2 + 3],
        0.4,
        'heatTitanium',
        4,
      );
    }
  }
  for (const x of [-0.42, -0.36, 0.4]) riser(k, x * w, d / 2 + 1.2, 0, H * 0.42, 1, 5);
  k.box('darkSteel', 0, 2, d / 2 + 0.4, w * 0.5, 9, 0.8, { relief: 10 }, 'b', 'lamp');
  k.box('blackSteel', -w / 2 - 1.2, H * 0.3, d * 0.2, 2, H * 0.56, d * 0.34, {}, '');
  k.wall('lamp', [-w / 2 - 2.3, H * 0.31, d * 0.05], [0, 0, 1], [-1, 0, 0], d * 0.3, H * 0.54, {
    relief: 6 + ((Math.floor(p.rng.next() * 3) + 1) % 4),
    seedA: 40,
  });
  lift(k, -w * 0.36, -d * 0.36, H * 0.86, 0.55);
  return H * 1.1;
};
