import type { Tier } from '../engine/quality';
import type { CityMood } from '../theme';

export const filmUrl = (mood: CityMood): string => `/city-video/${mood}.mp4`;

/** Phones held upright get the film; `?film=off` shows them the live city, to compare. */
export const wantsFilm = (tier: Tier, search: string, w: number, h: number): boolean =>
  tier === 'phone' && w / h < 0.8 && new URLSearchParams(search).get('film') !== 'off';

/** The films are not in git (ADR-123): where they were not put, the live city is shown. */
export async function filmIsThere(): Promise<boolean> {
  try {
    const r = await fetch(filmUrl('night'), { method: 'HEAD' });
    return r.ok && (r.headers.get('content-type') ?? '').startsWith('video/');
  } catch {
    return false;
  }
}
