import type { Kit, P3 } from './kit';
import { norm } from './kit';
import { SIDE } from './metro-plan';
import { Y } from './metro-station';
import { OVER } from './metro-way';
import { globe } from './street';

const [FROM, TO] = OVER;
const SPAN = TO - FROM;
/** Metres from the middle line to each arch, and how far it rises over the beams. */
const X = 11.2;
const RISE = 19;
const FOOT = Y - 2.6;
const N = 24;
const HANG = 12;

/** Height of an arch's middle at `t`, 0 to 1 along it. */
const arch = (t: number): number => FOOT + 0.8 + (RISE + 2) * 4 * t * (1 - t);

/**
 * Carries both beams over the river's ring and the road round it in one leap: two steel bows with the line hung between them, on a
 * hammer-headed pier at each bank. It lies along +z from the tower's middle.
 */
export function riverArch(k: Kit): void {
  for (const e of [-1, 1]) {
    for (let i = 0; i < N; i++) rib(k, e, i / N, (i + 1) / N);
    for (let i = 1; i < HANG; i++) {
      const t = i / HANG;
      const top = arch(t) - 0.6;
      const z = FROM + t * SPAN;
      if (top > Y) k.box('bronze', e * X, Y - 1.7, z, 0.13, top - Y + 1.7, 0.13, {}, 'tb');
    }
    k.box('blackSteel', e * X, Y - 2.9, (FROM + TO) / 2, 0.7, 1.2, SPAN, {}, '');
    k.box('bronze', e * (X + 0.38), Y - 2.5, (FROM + TO) / 2, 0.08, 0.36, SPAN, {}, '');
    k.box(
      'darkSteel',
      e * (X + 0.38),
      Y - 2.02,
      (FROM + TO) / 2,
      0.1,
      0.2,
      SPAN,
      { relief: 5 },
      '',
      'lamp',
    );
  }
  // the floor beams that the line rests on, and the ties between the bows where a train passes well below them
  for (let i = 0; i <= HANG; i++) {
    const t = i / HANG;
    const z = FROM + t * SPAN;
    k.box('blackSteel', 0, Y - 2.75, z, X * 2, 1.05, 0.7, {}, '');
    if (i && i < HANG && arch(t) > Y + 9) {
      k.box('galvanised', 0, arch(t) - 0.3, z, X * 2, 0.6, 0.5, {}, '');
    }
  }
  for (const z of [FROM, TO]) pier(k, z);
}

/** A piece of one bow: a box that tapers towards the crown, its outer face lined with light. */
function rib(k: Kit, e: number, t0: number, t1: number): void {
  const end = (t: number): { y: number; z: number; h: number; n: P3 } => {
    const d = 0.01;
    const n = norm(0, d * 2 * SPAN, -(arch(t + d) - arch(t - d)));
    return { y: arch(t), z: FROM + t * SPAN, h: 0.62 + 0.5 * Math.abs(2 * t - 1), n };
  };
  const a = end(t0);
  const b = end(t1);
  const w = 0.5;
  const p = (q: typeof a, s: number, x: number): P3 => [
    e * X + x,
    q.y + q.n[1] * q.h * s,
    q.z + q.n[2] * q.h * s,
  ];
  const f = { surf: 'galvanised' as const, drip: 0.5 };
  k.quad('solid', p(b, 1, -w), p(a, 1, -w), p(a, 1, w), p(b, 1, w), b.n, f, b.n, a.n, a.n);
  const down = ({ n }: typeof a): P3 => [0, -n[1], -n[2]];
  k.quad('solid', p(a, -1, -w), p(b, -1, -w), p(b, -1, w), p(a, -1, w), down(a), f, down(b));
  for (const s of [-1, 1]) {
    const [u, v] = s > 0 ? [b, a] : [a, b];
    k.quad('solid', p(u, -1, s * w), p(v, -1, s * w), p(v, 1, s * w), p(u, 1, s * w), [s, 0, 0], f);
    k.quad(
      'lamp',
      p(u, -0.16, s * (w + 0.03)),
      p(v, -0.16, s * (w + 0.03)),
      p(v, 0.16, s * (w + 0.03)),
      p(u, 0.16, s * (w + 0.03)),
      [s, 0, 0],
      { relief: s === e ? 3 : 10 },
    );
  }
}

/** A hammer-headed pier of black steel and bronze, with a lantern over each bow's foot. */
function pier(k: Kit, z: number): void {
  k.box('blackSteel', 0, -0.2, z, 7.4, 2, 5, { base: 0 });
  k.box('bronze', 0, 1.8, z, 6.6, 0.4, 4.4, {}, '');
  k.box('blackSteel', 0, 2.2, z, 5.2, 10.4, 3.2, { drip: 0.4 });
  for (const x of [-2.4, -1.2, 0, 1.2, 2.4]) k.box('bronze', x, 2.2, z, 0.3, 11.2, 3.7, {});
  for (let i = 0; i < 4; i++) {
    const w = 8.5 + i * 5;
    k.box('blackSteel', 0, 12.6 + i * 1.55, z, w, 1.55, 3.4 + i * 0.2, { drip: 0.2 }, '');
    k.box('bronze', 0, 14 + i * 1.55, z, w + 0.3, 0.16, 3.7 + i * 0.2, {}, '');
  }
  for (const e of [-1, 1]) {
    k.box('blackSteel', e * X, FOOT - 0.9, z, 2.2, 5.4, 3, { drip: 0.3 });
    k.box('bronze', e * X, FOOT + 4.5, z, 2.6, 0.4, 3.4, {}, '');
    k.box('brass', e * X, FOOT + 4.9, z, 1.3, 1, 1.7, {});
    globe(k, e * X, FOOT + 7, z, 1.05);
    k.box('bronze', e * SIDE, Y - 1.75, z, 1.5, 0.2, 3.9, {}, '');
  }
}
