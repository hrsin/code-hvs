/** Shapes of the metro's ways on the map: straights, arcs and the loop at the end of a branch. Plain numbers, for the worker that plans the skyline. */
export type Flat = readonly [number, number];
/** A corner of a way, and the radius it is rounded with. */
export type Corner = readonly [x: number, z: number, r?: number];

/** Metres between two points of a way as it is first drawn. */
const FINE = 1.5;

/** Points on an arc, without its first. `a` is measured from +x towards +z. */
export function arc(x: number, z: number, r: number, a0: number, a1: number): Flat[] {
  const n = Math.max(1, Math.ceil((Math.abs(a1 - a0) * r) / FINE));
  return Array.from({ length: n }, (_, i) => {
    const a = a0 + ((a1 - a0) * (i + 1)) / n;
    return [x + Math.cos(a) * r, z + Math.sin(a) * r];
  });
}
/** Points on a straight, without its first. */
function straight(a: Flat, b: Flat): Flat[] {
  const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / FINE));
  return Array.from({ length: n }, (_, i) => {
    const t = (i + 1) / n;
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  });
}

/** A way through the corners given, each rounded to its radius. */
export function rounded(corners: readonly Corner[]): Flat[] {
  const out: Flat[] = [[corners[0]![0], corners[0]![1]]];
  const go = (p: Flat): void => void out.push(...straight(out[out.length - 1]!, p));
  for (let i = 1; i < corners.length - 1; i++) {
    const [x, z, r = 100] = corners[i]!;
    const from = corners[i - 1]!;
    const to = corners[i + 1]!;
    const a = Math.atan2(z - from[1], x - from[0]);
    const b = Math.atan2(to[1] - z, to[0] - x);
    const turn = Math.atan2(Math.sin(b - a), Math.cos(b - a));
    if (Math.abs(turn) < 1e-3) {
      go([x, z]);
      continue;
    }
    const back = r * Math.tan(Math.abs(turn) / 2);
    const s = Math.sign(turn);
    const p: Flat = [x - Math.cos(a) * back, z - Math.sin(a) * back];
    go(p);
    out.push(
      ...arc(
        p[0] - Math.sin(a) * r * s,
        p[1] + Math.cos(a) * r * s,
        r,
        a - (s * Math.PI) / 2,
        a - (s * Math.PI) / 2 + turn,
      ),
    );
  }
  const end = corners[corners.length - 1]!;
  go([end[0], end[1]]);
  return out;
}

/** The same way `d` metres to its right. */
export const beside = (way: readonly Flat[], d: number): Flat[] =>
  way.map(([x, z], i) => {
    const a = way[Math.max(0, i - 1)]!;
    const b = way[Math.min(way.length - 1, i + 1)]!;
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [x - ((b[1] - a[1]) / L) * d, z + ((b[0] - a[0]) / L) * d];
  });

/**
 * The end of a branch: the track out goes left round a whole block and comes back beside itself. `from` is where the branch's middle
 * line ends and `to` its last direction, `about` the middle of the block, `easy` the radius of the bend that brings it back into line.
 */
export function teardrop(from: Flat, to: Flat, about: Flat, side: number, easy: number): Flat[] {
  const [dx, dz] = to;
  const a0 = (about[0] - from[0]) * dx + (about[1] - from[1]) * dz;
  const h = (about[0] - from[0]) * dz - (about[1] - from[1]) * dx;
  const R = h + side;
  // along the branch, and to its left
  const at = (a: number, b: number): Flat => [from[0] + dx * a + dz * b, from[1] + dz * a - dx * b];
  const turned = Math.atan2(dz, dx);
  const round = (a: number, b: number, r: number, f0: number, f1: number): Flat[] => {
    const [x, z] = at(a, b);
    return arc(x, z, r, turned - f0, turned - f1);
  };
  const far = Math.sqrt((R + easy) ** 2 - (h - side - easy) ** 2);
  const f = Math.atan2(side + easy - h, -far);
  const last = f < 0 ? f + Math.PI * 2 : f;
  return [
    at(0, -side),
    ...straight(at(0, -side), at(a0, -side)),
    ...round(a0, h, R, -Math.PI / 2, last),
    ...round(a0 - far, side + easy, easy, last - Math.PI, -Math.PI / 2),
    ...straight(at(a0 - far, side), at(0, side)),
  ];
}

/** A closed way with its bends eased in and out, as points the same distance apart. */
export function eased(way: readonly Flat[], steps: number): { points: Flat[]; length: number } {
  const even = spaced(way, Math.round(lengthOf(way) / 2));
  const n = even.points.length;
  const W = 7;
  const soft = even.points.map((_, i): Flat => {
    let x = 0;
    let z = 0;
    let all = 0;
    for (let j = -W; j <= W; j++) {
      const k = Math.exp(-((j / 3) ** 2));
      const p = even.points[(i + j + n) % n]!;
      x += p[0] * k;
      z += p[1] * k;
      all += k;
    }
    return [x / all, z / all];
  });
  return spaced(soft, steps);
}
export const lengthOf = (way: readonly Flat[]): number =>
  way.reduce((L, p, i) => {
    const q = way[(i + 1) % way.length]!;
    return L + Math.hypot(q[0] - p[0], q[1] - p[1]);
  }, 0);

function spaced(way: readonly Flat[], n: number): { points: Flat[]; length: number } {
  const length = lengthOf(way);
  const points: Flat[] = [];
  let done = 0;
  for (let i = 0; i < way.length && points.length < n; i++) {
    const p = way[i]!;
    const q = way[(i + 1) % way.length]!;
    const L = Math.hypot(q[0] - p[0], q[1] - p[1]);
    while (L > 0 && points.length < n && (points.length * length) / n <= done + L) {
      const t = ((points.length * length) / n - done) / L;
      points.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]);
    }
    done += L;
  }
  return { points, length };
}
