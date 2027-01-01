import type { Tier } from '../engine/quality';
import { detectTier, type DeviceSignals } from '../quality';
import type { CityMood } from '../theme';
import type { FilmCut } from './timing';

const filmName = (mood: CityMood, cut: FilmCut): string => (cut === 'wide' ? `${mood}-wide` : mood);

/**
 * The film of a time of day, best first: the browser takes the first it can play, and the next if that one fails.
 * HEVC keeps skies clean at a low rate; H.264, smaller in pixels, is for phones without it (ADR-126).
 */
export const filmSources = (
  mood: CityMood,
  cut: FilmCut = 'tall',
): { src: string; type: string }[] => [
  {
    src: `/city-video/${filmName(mood, cut)}-hevc.mp4`,
    type: 'video/mp4; codecs="hvc1.1.6.L123.B0"',
  },
  { src: `/city-video/${filmName(mood, cut)}-avc.mp4`, type: 'video/mp4; codecs="avc1.64002a"' },
];

/**
 * Which film a device gets, if any. Phones held upright get the tall one. Weaker computers get the wide one, and the 3D
 * city only when they ask to fly (ADR-137). `?film=off` shows the live city, to compare; `?film=on` gives a strong
 * computer the film.
 * `calm`: at `medium` only because the visitor wants less motion (weaker ones never get here: `staysStill`).
 */
export function filmFor(
  tier: Tier,
  search: string,
  w: number,
  h: number,
  calm = false,
): FilmCut | null {
  const asked = new URLSearchParams(search).get('film');
  if (asked === 'off') return null;
  if (tier === 'phone') return w / h < 0.8 ? 'tall' : null;
  if (w < h) return null;
  return asked === 'on' || (tier !== 'high' && !calm) ? 'wide' : null;
}

/**
 * A weaker computer whose visitor saves data or wants less motion gets the still picture instead of a film (ADR-137).
 * A strong one keeps its 3D city, calm.
 */
export function staysStill(s: DeviceSignals): boolean {
  if (!s.saveData && !s.reducedMotion) return false;
  const tier = detectTier({ ...s, reducedMotion: false });
  return tier === 'medium' || tier === 'low';
}

/** The films are not in git (ADR-123): where they were not put, the live city is shown. */
export async function filmIsThere(cut: FilmCut): Promise<boolean> {
  try {
    const r = await fetch(filmSources('night', cut)[1]!.src, { method: 'HEAD' });
    return r.ok && (r.headers.get('content-type') ?? '').startsWith('video/');
  } catch {
    return false;
  }
}
