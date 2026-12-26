import { T, type N } from '../../engine/tsl';
const { abs, float, floor, fract, fwidth, max, min, mix, sin, smoothstep, step, vec2, length } = T;
const hash = (v: N): N => fract(sin(v.mul(127.1)).mul(43758.5453));
/** A line of steady width on the screen, wherever `d` is zero. */
const line = (d: N, w: number): N => {
  const f = max(fwidth(d), 1e-4);
  return smoothstep(f.mul(1.4).add(w), f.mul(0.4).add(w).sub(f.mul(0.4)), abs(d));
};
const frame = (p: N, c: N, h: N): N => {
  const q = abs(p.sub(c)).sub(h);
  return max(q.x, q.y);
};

/** Pictures for the foot of each pane, 0 to 1 both ways, brightness only. They show what the words above them say. */
export function diagram(i: number, p: N, t: N): N {
  // five separate boards slide together into one
  if (i === 0) {
    const c = fract(t.mul(0.1));
    const k = smoothstep(0.1, 0.42, c).mul(smoothstep(1, 0.86, c));
    let o: N = float(0);
    for (let j = 0; j < 5; j++) {
      const at = mix(
        vec2(0.14 + j * 0.18, 0.5 + (j % 2 ? 0.14 : -0.1)),
        vec2(0.5 + (j - 2) * 0.018, 0.5 + (j - 2) * 0.05),
        k,
      );
      const d = frame(p, at, mix(vec2(0.07, 0.17), vec2(0.19, 0.24), k));
      o = max(o, line(d, 0.002).add(smoothstep(0, -0.01, d).mul(0.05)));
    }
    const chip = frame(p, vec2(0.5, 0.6), vec2(0.045, 0.1));
    const pulse = step(0.5, fract(p.x.mul(22).sub(t.mul(2))))
      .mul(line(p.y.sub(0.6), 0.003))
      .mul(smoothstep(0.2, 0.1, abs(p.x.sub(0.5))));
    return max(o, max(line(chip, 0.003), pulse).mul(k)).mul(0.85);
  }
  // many channels recorded side by side
  if (i === 1) {
    let o: N = float(0);
    for (let j = 0; j < 6; j++) {
      const x = p.x.mul(1 + j * 0.13).add(t.mul(0.035 + j * 0.006));
      const y = float(0.13 + j * 0.145).add(
        sin(x.mul(26 + j * 7).add(j * 2))
          .mul(
            sin(x.mul(9 + j))
              .mul(0.5)
              .add(0.5),
          )
          .mul(0.055),
      );
      o = max(o, line(p.y.sub(y), 0.004).mul(0.55 + (j % 3) * 0.2));
    }
    return o.mul(smoothstep(0.03, 0.08, p.x)).mul(smoothstep(0.97, 0.92, p.x));
  }
  // a row of battery cells, evened out one after another
  const n = 14;
  const x = p.x.sub(0.06).div(0.88).mul(n);
  const cell = floor(x);
  const u = fract(x);
  const even = smoothstep(
    -1.5,
    1.5,
    fract(t.mul(0.08))
      .mul(n + 8)
      .sub(cell)
      .sub(2),
  );
  const level = mix(hash(cell.add(3)).mul(0.5).add(0.34), 0.78, even);
  const box = max(abs(u.sub(0.5)).sub(0.36), abs(p.y.sub(0.5)).sub(0.36));
  const seg = step(fract(p.y.mul(16)), 0.74);
  const full = step(p.y, level.mul(0.72).add(0.14))
    .mul(step(0.14, p.y))
    .mul(step(abs(u.sub(0.5)), 0.28))
    .mul(seg);
  return max(line(box, 0.02).mul(0.7), full.mul(mix(0.35, 0.8, even)))
    .mul(step(0, x))
    .mul(step(x, n))
    .mul(min(length(vec2(1, 0)), 1));
}
