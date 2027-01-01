import { FACE, type Look, type P2, type P3, type Sheet } from './backdrop-sheet';

/** The middle of the flying area (city/limit.ts): bearings of the backdrop are counted from here. */
export const MIDDLE = { x: 0, z: -1006 } as const;

export const bearing = (degrees: number, metres: number): P2 => {
  const a = (degrees * Math.PI) / 180;
  return [MIDDLE.x + Math.sin(a) * metres, MIDDLE.z - Math.cos(a) * metres];
};

const unit = ([x, y, z]: P3): P3 => {
  const l = Math.hypot(x, y, z) || 1;
  return [x / l, y / l, z / l];
};

/**
 * A place in the distance that looks towards the city. Shapes are given in its own metres: `a` to the right as the city
 * sees it, `y` up, `f` towards the city. Only the faces the city can see are made.
 */
export class Site {
  private out: P2;
  constructor(
    private s: Sheet,
    private at: P2,
    private look: Look,
  ) {
    const dx = at[0] - MIDDLE.x;
    const dz = at[1] - MIDDLE.z;
    const l = Math.hypot(dx, dz);
    this.out = [dx / l, dz / l];
  }

  private turn([a, y, f]: P3): P3 {
    const [x, z] = this.out;
    return [-z * a - x * f, y, x * a - z * f];
  }

  private point(p: P3, n: P3, at: P2, look = this.look): number {
    const [x, y, z] = this.turn(p);
    return this.s.point([x + this.at[0], y, z + this.at[1]], this.turn(unit(n)), at, look);
  }

  /** A face with four corners and one or two normals: the second belongs to its last two corners. */
  face(c: readonly [P3, P3, P3, P3], n: P3, far: P3 = n, look = this.look): void {
    const at = (p: P3): P2 => [p[0] + p[2], p[1]];
    const [a, b, d, e] = c;
    this.s.join(
      this.point(a, n, at(a), look),
      this.point(b, n, at(b), look),
      this.point(d, far, at(d), look),
      this.point(e, far, at(e), look),
    );
  }

  /** A block: `a0..a1` wide, `y0..y1` high, its front `f` metres towards the city and `deep` metres deep. */
  box(a0: number, a1: number, y0: number, y1: number, f = 0, deep = 200): void {
    const b = f - deep;
    for (const [q, n] of [
      [
        [
          [a0, y1, f],
          [a1, y1, f],
          [a1, y1, b],
          [a0, y1, b],
        ],
        [0, 1, 0],
      ],
      [
        [
          [a0, y0, b],
          [a0, y0, f],
          [a0, y1, f],
          [a0, y1, b],
        ],
        [-1, 0, 0],
      ],
      [
        [
          [a1, y0, f],
          [a1, y0, b],
          [a1, y1, b],
          [a1, y1, f],
        ],
        [1, 0, 0],
      ],
      [
        [
          [a0, y0, f],
          [a1, y0, f],
          [a1, y1, f],
          [a0, y1, f],
        ],
        [0, 0.1, 1],
      ],
    ] as const) {
      this.face(q, n);
    }
  }

  /** A turned shape, of which the front half is made, from its top down: each step hides the foot of the one above. */
  turned(line: readonly P2[], sides: number, smooth = false, a = 0, f = 0): void {
    for (let i = line.length - 1; i > 0; i--) {
      const [r1, y1] = line[i]!;
      const [r0, y0] = line[i - 1]!;
      const rise = r0 - r1;
      const up = y1 - y0 || 1e-3;
      const corner = (k: number, r: number, y: number): P3 => {
        const p = (k / sides - 0.5) * Math.PI;
        return [a + Math.sin(p) * r, y, f + Math.cos(p) * r];
      };
      const normal = (k: number): P3 => {
        const p = (k / sides - 0.5) * Math.PI;
        return [Math.sin(p) * up, rise, Math.cos(p) * up];
      };
      // from the rim to the middle, so that the side that looks at the city lies on top
      for (let m = 0; m < sides; m++) {
        const k = m % 2 ? sides - 1 - (m - 1) / 2 : m / 2;
        const n = smooth ? normal(k) : normal(k + 0.5);
        this.face(
          [corner(k, r0, y0), corner(k, r1, y1), corner(k + 1, r1, y1), corner(k + 1, r0, y0)],
          n,
          smooth ? normal(k + 1) : n,
        );
      }
    }
  }

  /** A warning light. */
  lamp(a: number, y: number, f = 0, size = 140): void {
    const look: Look = { face: FACE.lamp, depth: this.look.depth };
    const corner = (x: number, z: number): number =>
      this.point([a + x * size, y + z * size, f], [0, 0, 1], [x, z], look);
    this.s.join(corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1));
  }
}
