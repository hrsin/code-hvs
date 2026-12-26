import { MOODS, type Mood, type MoodName } from './moods';
/** Seconds from one time of day to another. */
const SECONDS = 2.5;
type V = [number, number, number];
const mix = (a: number, b: number, k: number): number => a + (b - a) * k;
const mix3 = (a: V, b: V, k: number): V => [
  mix(a[0], b[0], k),
  mix(a[1], b[1], k),
  mix(a[2], b[2], k),
];
/**
 * Moves every number of a mood towards another. The sun cannot simply slide from dusk to the moon's place, or its shadows would sweep the whole city:
 * its own light sinks to nothing, it changes place unseen, and rises again. All else blends straight through.
 */
export class MoodBlend {
  now: Mood;
  name: MoodName;
  private from: Mood;
  private to: Mood;
  private t = 1;
  constructor(name: MoodName) {
    this.name = name;
    this.now = this.from = this.to = MOODS[name];
  }
  get moving(): boolean {
    return this.t < 1;
  }
  /** Share of the way, eased. */
  get share(): number {
    const t = this.t;
    return t * t * (3 - 2 * t);
  }
  start(name: MoodName, instant: boolean): void {
    this.name = name;
    this.from = this.now;
    this.to = MOODS[name];
    this.t = instant ? 1 : 0;
    if (instant) this.now = this.to;
  }
  /** Returns true in the frame in which the sun takes its new place. */
  step(dt: number): boolean {
    if (this.t >= 1) return false;
    const a = this.from;
    const b = this.to;
    const before = this.share;
    this.t = Math.min(1, this.t + dt / SECONDS);
    const k = this.share;
    if (k >= 1) {
      this.now = b;
      return before < 0.5;
    }
    const side = k < 0.5 ? a : b;
    const low = Math.min(1, Math.abs(2 * k - 1) * 1.25) ** 1.5;
    const m: Record<string, unknown> = {};
    for (const [key, v] of Object.entries(a)) {
      const w = b[key as keyof Mood];
      m[key] = typeof v === 'number' ? mix(v, w as number, k) : mix3(v as V, w as V, k);
    }
    const n = m as unknown as Mood;
    n.sunDir = side.sunDir;
    n.sun = side.sun;
    n.sunPower = side.sunPower * low;
    n.shaft = side.shaft * low;
    n.hazeSun = mix3(n.haze, side.hazeSun, low);
    this.now = n;
    return before < 0.5 && k >= 0.5;
  }
}
