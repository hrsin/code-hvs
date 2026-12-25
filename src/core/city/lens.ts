/** The dials of photo mode: what each can do, and how its slider's place becomes a value. */
import type { Lens } from './halcyon/play-types';

export interface Dial {
  key: 'mm' | 'focus' | 'blur' | 'roll' | 'rain';
  name: string;
  low: number;
  high: number;
  step: number | 'any';
  /** Even steps by ratio, for what ranges from near to far. */
  log?: boolean;
  say(v: number): string;
}

const percent = (v: number) => `${Math.round(v * 100)}%`;

export const DIALS: readonly Dial[] = [
  {
    key: 'mm',
    name: 'Lens',
    low: 14,
    high: 200,
    step: 'any',
    log: true,
    say: (v) => `${Math.round(v)} mm`,
  },
  {
    key: 'focus',
    name: 'Focus',
    low: 1,
    high: 900,
    step: 'any',
    log: true,
    say: (v) => (v >= 890 ? 'far away' : `${v < 10 ? v.toFixed(1) : Math.round(v)} m`),
  },
  { key: 'blur', name: 'Blur', low: 0, high: 1, step: 0.01, say: (v) => (v ? percent(v) : 'off') },
  { key: 'roll', name: 'Tilt', low: -30, high: 30, step: 1, say: (v) => `${Math.round(v)}°` },
  { key: 'rain', name: 'Rain', low: 0, high: 1, step: 0.05, say: (v) => (v ? percent(v) : 'none') },
];

export const toSlider = (d: Dial, v: number): number => (d.log ? Math.log(v) : v);
export const fromSlider = (d: Dial, at: number): number => (d.log ? Math.exp(at) : at);

/** What stands beside the slider. Rain that nobody set is the weather there is. */
export const reading = (d: Dial, lens: Lens): string => {
  const v = lens[d.key];
  return v === null ? 'as it is' : d.say(v);
};

/** city-dusk-2026-12-25-14-03-20.png */
export const pictureName = (mood: string, now: Date): string =>
  `city-${mood}-${now.toISOString().slice(0, 19).replace(/[T:]/g, '-')}.png`;
