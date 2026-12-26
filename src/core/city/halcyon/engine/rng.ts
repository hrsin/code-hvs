/** Small seeded generator (mulberry32), so the city is identical on every visit. */
export class Rng {
  constructor(private s: number) {}
  /** Where it stands: `new Rng(state)` goes on from here. */
  get state(): number {
    return this.s | 0;
  }
  next(): number {
    let t = (this.s += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  range(a: number, b: number): number {
    return a + (b - a) * this.next();
  }
  int(a: number, b: number): number {
    return Math.floor(this.range(a, b + 1));
  }
  chance(p: number): boolean {
    return this.next() < p;
  }
  pick<X>(l: readonly X[]): X {
    return l[Math.floor(this.next() * l.length)] as X;
  }
  fork(k: number): Rng {
    return new Rng((this.s ^ Math.imul(k + 1, 0x9e3779b1)) | 0);
  }
}
export const SEED = 1939;
