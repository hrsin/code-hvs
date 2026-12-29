/**
 * Made-up city loads for `?sample=1` in `astro dev` (ADR-120, see sample.ts): invented to show
 * the card's layout, not taken from any measurement.
 */
import type { StoredEvent } from './events';

/** ms on a computer, and how many times longer on a phone. */
const SHAPE = {
  paint: [400, 1.5],
  app: [250, 1.8],
  engine: [600, 1.6],
  files: [900, 1.9],
  build: [1500, 1.5],
  sky: [300, 1.7],
  shaders: [1100, 1.7],
  draw: [120, 2],
} as const;

/** One load for each visit that began on the home page. */
export function sampleCity(events: StoredEvent[], r: () => number): StoredEvent[] {
  const out: StoredEvent[] = [];
  for (const e of events) {
    if (e.t !== 'view' || !e.first || e.path !== '/') continue;
    const { at, country, continent, device, view } = e;
    const base = { t: 'city' as const, view, at, country, continent, device };
    if (r() < 0.06) {
      out.push({ ...base, left: true });
      continue;
    }
    const slow = 0.6 + r() * 1.1;
    const took = (k: keyof typeof SHAPE) =>
      Math.round(SHAPE[k][0] * (device === 'desktop' ? 1 : SHAPE[k][1]) * slow * (0.8 + r() * 0.4));
    const stages = {
      paint: took('paint'),
      app: took('app'),
      engine: took('engine'),
      files: took('files'),
      build: took('build'),
      sky: took('sky'),
      shaders: took('shaders'),
      draw: took('draw'),
    };
    const total = Object.values(stages).reduce((a, b) => a + b, 0);
    const fps = Math.round(device === 'desktop' ? 48 + r() * 12 : 24 + r() * 20);
    out.push({ ...base, total, stages, ...(r() < 0.8 ? { fps } : {}) });
  }
  return out;
}
