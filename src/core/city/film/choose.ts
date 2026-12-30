import type { Tier } from '../engine/quality';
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

/** Phones held upright get the film; `?film=off` shows them the live city, to compare. */
export const wantsFilm = (tier: Tier, search: string, w: number, h: number): boolean =>
  tier === 'phone' && w / h < 0.8 && new URLSearchParams(search).get('film') !== 'off';

/** `?film=trial` on a computer: the film in front, the 3D city built and timed behind it (ADR-136). Nobody else sees it. */
export const wantsTrial = (tier: Tier, search: string): boolean =>
  tier !== 'phone' && new URLSearchParams(search).get('film') === 'trial';

/** The films are not in git (ADR-123): where they were not put, the live city is shown. */
export async function filmIsThere(): Promise<boolean> {
  try {
    const r = await fetch(filmSources('night')[1]!.src, { method: 'HEAD' });
    return r.ok && (r.headers.get('content-type') ?? '').startsWith('video/');
  } catch {
    return false;
  }
}
