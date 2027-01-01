import type { Kit, P3 } from './kit';
import { norm } from './kit';
import { BRIDGE, WATER_Y } from './river-plan';
import { globe } from './street';

/** How a bridge lies on its banks: metres to the foot on either side of the water's middle, and the height it ends at. */
export interface Lie {
  back: number;
  front: number;
  backY: number;
  /** Half the water it spans. */
  half: number;
}

const N = 28;
const H = BRIDGE.half;

/** The road's height along a bridge: a long soft hump, level where it meets the street and at the crown. */
function road(s: number, l: Lie): number {
  const [far, end] = s < 0 ? [l.back, l.backY] : [l.front, -0.12];
  const t = Math.min(1, Math.abs(s) / far);
  return end + (BRIDGE.crown - end) * (0.5 + 0.5 * Math.cos(Math.PI * t));
}

/**
 * A steel road bridge on one broad arch edged with bronze, its road rising over the water between parapets of matt black glass, with stepped pylons at the banks that carry bronze fins
 * and a glass globe. It crosses along z, with the water's middle at 0.
 */
export function roadBridge(k: Kit, l: Lie): void {
  const span = l.half - 1.4;
  const top = BRIDGE.crown - 1.5;
  const foot = WATER_Y - 2;
  const soffit = (s: number): number =>
    Math.abs(s) >= span ? foot : -1.4 + (top + 1.4) * Math.sqrt(1 - (s / span) ** 2);
  // closer together towards the springing, where the arch is steep
  const cuts = [
    -l.back,
    -l.half - 4,
    ...Array.from({ length: N + 1 }, (_, i) => -Math.cos((i / N) * Math.PI) * span),
    l.half + 4,
    l.front,
  ];
  const steps = cuts.flatMap((c, i) => {
    const n = cuts[i + 1];
    if (n === undefined) return [];
    const parts = n - c > 8 ? 5 : 1;
    return Array.from({ length: parts }, (_, j) => [
      c + ((n - c) * j) / parts,
      c + ((n - c) * (j + 1)) / parts,
    ]);
  }) as [number, number][];
  for (const [a, b] of steps) {
    const ya = road(a, l);
    const yb = road(b, l);
    const inside = Math.abs(a + b) / 2 < span;
    const ca = inside ? Math.max(foot, soffit(a)) : foot;
    const cb = inside ? Math.max(foot, soffit(b)) : foot;
    const up = norm(0, b - a, ya - yb);
    k.quad('solid', [-H, ya, a], [-H, yb, b], [H, yb, b], [H, ya, a], up, {
      surf: 'pavers',
      u0: a,
      v0: 0,
    });
    k.quad(
      'solid',
      [-5, ya + 0.03, a],
      [-5, yb + 0.03, b],
      [5, yb + 0.03, b],
      [5, ya + 0.03, a],
      up,
      {
        surf: 'asphalt',
        u0: a,
        v0: 0,
      },
    );
    for (const e of [-1, 1]) {
      const X = e * (H + 0.1);
      const [p, q, yp, yq, cp, cq] = e > 0 ? [b, a, yb, ya, cb, ca] : [a, b, ya, yb, ca, cb];
      // the face, the string course under the road, and the parapet with its coping
      k.quad('solid', [X, cp, p], [X, cq, q], [X, yq, q], [X, yp, p], [e, 0, 0], {
        surf: 'brushedSteel',
        u0: -e * p,
        drip: 0.6,
      });
      strip(k, e, X, 0.45, p, q, yp - 0.35, yq - 0.35, 0.42);
      parapet(k, e, p, q, yp, yq);
    }
    if (inside) {
      const dn = norm(0, -(b - a), cb - ca);
      k.quad('solid', [-H, ca, a], [H, ca, a], [H, cb, b], [-H, cb, b], dn, {
        surf: 'gunmetal',
        u0: 0,
        v0: a,
        ao: [0.55, 0.55],
      });
      // the arch's own ring of bronze, standing a hand proud
      for (const e of [-1, 1]) {
        const X = e * (H + 0.34);
        const out = norm(0, b - a, ca - cb);
        const g = 1.05;
        const P = (s: number, y: number, o: number): P3 => [X, y + out[1] * o, s + out[2] * o];
        const [p, q, yp, yq] = e > 0 ? [b, a, cb, ca] : [a, b, ca, cb];
        k.quad('solid', P(p, yp, 0), P(q, yq, 0), P(q, yq, g), P(p, yp, g), [e, 0, 0], {
          surf: 'bronze',
          drip: 0.5,
        });
      }
    }
  }
  for (const e of [-1, 1]) {
    for (const s of [-1, 1]) pylon(k, e * (H + 0.6), s * (l.half + 1.5));
    // its crown: a bronze fan over a lit slot
    k.box('bronze', e * (H + 0.5), top - 0.5, 0, 0.5, 3.1, 1.5, {}, '');
    k.box('darkSteel', e * (H + 0.8), top, 0, 0.14, 2, 0.5, { relief: 1 }, '', 'lamp');
    for (const s of [-l.half * 0.52, l.half * 0.52]) {
      const y = road(s, l);
      k.lathe(
        'bronze',
        e * (H - 0.3),
        s,
        [
          [0.2, y + 1],
          [0.1, y + 1.5],
          [0.08, y + 4.4],
          [0.2, y + 4.5],
        ],
        6,
      );
      globe(k, e * (H - 0.3), y + 4.85, s, 0.36);
    }
  }
}

/** A band along the bridge's side that stands out from it, following the road's rise. */
function strip(
  k: Kit,
  e: number,
  x: number,
  out: number,
  p: number,
  q: number,
  yp: number,
  yq: number,
  h: number,
): void {
  const X = x + e * out;
  const f = { surf: 'champagneAluminium' as const, drip: 0.2 };
  k.quad('solid', [X, yp, p], [X, yq, q], [X, yq + h, q], [X, yp + h, p], [e, 0, 0], f);
  k.quad('solid', [X, yp + h, p], [X, yq + h, q], [x, yq + h, q], [x, yp + h, p], [0, 1, 0], f);
  k.quad('solid', [x, yp, p], [x, yq, q], [X, yq, q], [X, yp, p], [0, -1, 0], {
    ...f,
    ao: [0.6, 0.6],
  });
}

function parapet(k: Kit, e: number, p: number, q: number, yp: number, yq: number): void {
  const x0 = e * (H + 0.1);
  const x1 = e * (H - 0.35);
  const h = 1.05;
  const f = { surf: 'mattBlackGlass' as const, drip: 0.3 };
  k.quad('solid', [x0, yp, p], [x0, yq, q], [x0, yq + h, q], [x0, yp + h, p], [e, 0, 0], f);
  k.quad('solid', [x1, yq, q], [x1, yp, p], [x1, yp + h, p], [x1, yq + h, q], [-e, 0, 0], f);
  k.quad('solid', [x0, yp + h, p], [x0, yq + h, q], [x1, yq + h, q], [x1, yp + h, p], [0, 1, 0], {
    surf: 'champagneAluminium',
  });
}

/** A stepped pier that rises from the water's edge, with fins and a globe. */
function pylon(k: Kit, x: number, z: number): void {
  k.box('mattBlackGlass', x, WATER_Y - 2, z, 3.2, 9.6, 4.2, { drip: 0.4 });
  k.box('champagneAluminium', x, 5, z, 3.6, 0.5, 4.6, { drip: 0.1 }, '');
  k.box('mattBlackGlass', x, 5.5, z, 2.2, 3.6, 3, { drip: 0.3 });
  k.box('champagneAluminium', x, 9.1, z, 2.6, 0.4, 3.4, {}, '');
  k.box('bronze', x, 9.5, z, 1.5, 0.9, 1.9, {});
  globe(k, x, 11.1, z, 0.78);
  for (const d of [-0.8, 0, 0.8]) k.box('bronze', x, 5.5, z + d, 2.5, 3.2, 0.16, {}, 'b');
  for (const s of [-1, 1]) {
    k.box('darkSteel', x + s * 1.62, 1.4, z, 0.1, 2.6, 0.5, { relief: 1 }, '', 'lamp');
  }
}
