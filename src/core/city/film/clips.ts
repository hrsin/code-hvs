/**
 * The film of the city in pieces: one for each place where the page rests, which goes round without a seam for as long as
 * somebody stays, and one for each way between two of them. The page, the recorder (scripts/film/) and the build
 * (scripts/city-films.ts) all go by this table. Free of three.js.
 */
import type { CityMood } from '../theme';
import { isRoll, ROLL_TIME, standAt, standOf, STANDS } from '../halcyon/camera/holds';

/** Folder of this recording. A new one gets a new name, so that browsers may keep the old files for good. */
export const TAKE = 'take-3';

/** `tall`: for phones held upright. `wide`: for everything else. */
export type FilmCut = 'tall' | 'wide';

/** Seconds of a stand's loop. Its last moment melts into its first. */
export const LOOP = 12;

/** One piece of a flight: seconds of its path (public/halcyon/paths), shown in `lasts` seconds of film. */
export interface Shot {
  from: number;
  to: number;
  lasts: number;
}
/** Seconds in which one shot melts into the next; both run meanwhile. */
export const MELT = 0.3;
/**
 * The flights, one for each section but the last. Whoever scrolls wants to arrive, so the long ones show how they set off, a
 * glimpse, and how they land. The whole way is there for those who fly themselves.
 */
export const SHOTS: readonly (readonly Shot[])[] = [
  [{ from: 0, to: 6, lasts: 2.6 }],
  [
    { from: 0, to: 2.9, lasts: 1.2 },
    { from: 6.2, to: 9.2, lasts: 1.5 },
  ],
  [
    { from: 0, to: 3.3, lasts: 1.2 },
    { from: 8.2, to: 11.4, lasts: 1.6 },
  ],
  [
    { from: 0, to: 2.4, lasts: 1 },
    { from: 3.2, to: 6, lasts: 1.1 },
    { from: 20.4, to: 23.6, lasts: 1.5 },
  ],
];
const length = (shots: readonly Shot[]): number =>
  shots.reduce((s, x) => s + x.lasts, 0) - MELT * (shots.length - 1);
/** Seconds the visitor spends on each flight. A flight's clip lasts as long as the flight. */
export const TRAVEL: readonly number[] = SHOTS.map((s) => Math.round(length(s) * 100) / 100);

/** `stand-k`: the loop at STANDS[k]. `way-k`: from stand k to the next. `back-k`: from stand k + 1 back to k, between two roles only. */
export type Clip = `${'stand' | 'way' | 'back'}-${number}`;
const all = STANDS.map((_, k) => k);
export const CLIPS: readonly Clip[] = [
  ...all.map((k): Clip => `stand-${k}`),
  ...all.slice(1).map((k): Clip => `way-${k - 1}`),
  ...all.filter(isRoll).map((k): Clip => `back-${k}`),
];
/** Seconds of a clip. */
export function lasts(clip: Clip): number {
  const [kind, k] = clip.split('-') as [string, string];
  if (kind === 'stand') return LOOP;
  return isRoll(Number(k)) ? ROLL_TIME : TRAVEL[STANDS[Number(k)]!.section]!;
}

/** What belongs to a place on the scroll: a loop, which plays by itself (`at` is null), or one second of a way. */
export interface Cue {
  clip: Clip;
  at: number | null;
}
/** `back`: the page is on its way up. Only between two roles is there a clip for that. */
export function cueAt(T: number, back = false): Cue {
  const near = standAt(T);
  const s = STANDS[near]!;
  const k = T > s.to ? near : near - 1;
  const [a, b] = [STANDS[k], STANDS[k + 1]];
  if ((T >= s.from && T <= s.to) || !a || !b) return { clip: `stand-${near}`, at: null };
  const u = (T - a.to) / (b.from - a.to);
  if (back && isRoll(k)) return { clip: `back-${k}`, at: (1 - u) * ROLL_TIME };
  return { clip: `way-${k}`, at: u * lasts(`way-${k}`) };
}
/** The stand of a section that links and the menu go to: at Experience the newest role. */
export const loopOf = (section: number): Clip => `stand-${standOf(section)}`;
/** The clips worth having next, nearest first: what the visitor sees if they go on, then if they go back. */
export function after(stand: number): Clip[] {
  const has = (c: Clip): boolean => CLIPS.includes(c);
  return (
    [
      `way-${stand}`,
      `stand-${stand + 1}`,
      `back-${stand - 1}`,
      `stand-${stand - 1}`,
    ] satisfies Clip[] as Clip[]
  ).filter(has);
}

/** One size of the film. HEVC needs about half the bits of H.264, which every device of the last fifteen years can play. */
export interface Rung {
  id: string;
  cut: FilmCut;
  w: number;
  h: number;
  codec: 'avc' | 'hevc';
  /** For a <source> and for asking the browser whether it can play it. */
  type: string;
  /** Megabits a second. */
  mbps: number;
}
const rung = (
  cut: FilmCut,
  short: number,
  codec: 'avc' | 'hevc',
  mbps: number,
  level: string,
): Rung => {
  const long = (short * 16) / 9;
  const [w, h] = cut === 'tall' ? [short, long] : [long, short];
  const name = codec === 'avc' ? `avc1.${level}` : `hvc1.1.6.${level}.B0`;
  return { id: `${short}-${codec}`, cut, w, h, codec, type: `video/mp4; codecs="${name}"`, mbps };
};
/** From the lightest to the sharpest. */
export const RUNGS: readonly Rung[] = [
  rung('tall', 720, 'avc', 3, '640020'),
  rung('tall', 1080, 'avc', 5.5, '64002a'),
  rung('tall', 1080, 'hevc', 3.5, 'L123'),
  rung('tall', 1440, 'hevc', 6.5, 'L153'),
  rung('wide', 720, 'avc', 3, '640020'),
  rung('wide', 1080, 'avc', 5.5, '64002a'),
  rung('wide', 1080, 'hevc', 3.5, 'L123'),
  rung('wide', 1440, 'hevc', 6.5, 'L153'),
  rung('wide', 2160, 'hevc', 12, 'L153'),
];

/** `dusk-wide-1080-hevc`: one time of day in one size, with all its clips. */
export const folder = (mood: CityMood, { cut, id }: Rung): string => `${mood}-${cut}-${id}`;
export const clipUrl = (mood: CityMood, r: Rung, clip: Clip): string =>
  `/city-video/${TAKE}/${folder(mood, r)}/${clip}.mp4`;
