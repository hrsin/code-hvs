import { norm, type P3 } from '../kit';
import { BufferAttribute, BufferGeometry } from 'three/webgpu';

/** Gold tracks that carry light. Each corner is a clean 45 degree turn, as on a circuit board; `run` measures metres along the track so pulses can travel it. */
export class Tracks {
  private p: number[] = [];
  private n: number[] = [];
  private run: number[] = [];
  private count = 0;
  add(pts: readonly P3[], wide: number, thick: number, out: (p: P3) => P3): void {
    let d = this.count++ * 53.7;
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i]!;
      const b = pts[i + 1]!;
      const L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) || 1;
      const dir: P3 = [(b[0] - a[0]) / L, (b[1] - a[1]) / L, (b[2] - a[2]) / L];
      const o = out([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2]);
      const s = norm(
        dir[1] * o[2] - dir[2] * o[1],
        dir[2] * o[0] - dir[0] * o[2],
        dir[0] * o[1] - dir[1] * o[0],
      );
      const u = norm(
        s[1] * dir[2] - s[2] * dir[1],
        s[2] * dir[0] - s[0] * dir[2],
        s[0] * dir[1] - s[1] * dir[0],
      );
      const at = (q: P3, x: number, y: number, e: number): P3 => [
        q[0] + s[0] * x * wide + u[0] * y * thick + dir[0] * e,
        q[1] + s[1] * x * wide + u[1] * y * thick + dir[1] * e,
        q[2] + s[2] * x * wide + u[2] * y * thick + dir[2] * e,
      ];
      const e = wide * 0.45;
      const C: [number, number][] = [
        [-0.5, -0.5],
        [0.5, -0.5],
        [0.5, 0.5],
        [-0.5, 0.5],
      ];
      const N: P3[] = [[-u[0], -u[1], -u[2]], s, u, [-s[0], -s[1], -s[2]]];
      for (let j = 0; j < 4; j++) {
        const [x0, y0] = C[j]!;
        const [x1, y1] = C[(j + 1) % 4]!;
        const A = at(a, x0, y0, -e);
        const B = at(a, x1, y1, -e);
        const D = at(b, x1, y1, e);
        const E = at(b, x0, y0, e);
        const nn = N[j]!;
        for (const [q, r] of [
          [A, d],
          [B, d],
          [D, d + L],
          [A, d],
          [D, d + L],
          [E, d + L],
        ] as const) {
          this.p.push(...q);
          this.n.push(...nn);
          this.run.push(r);
        }
      }
      d += L;
    }
  }
  build(): BufferGeometry {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(this.p), 3));
    g.setAttribute('normal', new BufferAttribute(new Float32Array(this.n), 3));
    g.setAttribute('aRun', new BufferAttribute(new Float32Array(this.run), 1));
    return g;
  }
}
