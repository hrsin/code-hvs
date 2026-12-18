/**
 * Takes today's snapshot of every automatic profile (ADR-076). One failing site never stops the
 * others and never throws: its reason is stored on the profile for the lab card.
 */
import { ProfileFetchError, type Fetch } from './fetch';
import type { ProfileStore } from './store';
import { dayOf, type AutoKind, type Values } from './types';

export type Fetcher = (username: string, f: Fetch) => Promise<Values>;

export async function refreshProfiles(
  store: ProfileStore,
  now: number,
  fetchers: Record<AutoKind, Fetcher>,
  f: Fetch,
  only?: number,
): Promise<{ updated: number; failed: number }> {
  const result = { updated: 0, failed: 0 };
  for (const p of await store.list()) {
    if (p.kind === 'manual' || !p.username || (only !== undefined && p.id !== only)) continue;
    try {
      const got = await fetchers[p.kind](p.username, f);
      // only the numbers this profile has, each a number or missing
      const values: Values = Object.fromEntries(
        p.metrics.map((m) => [m, typeof got[m] === 'number' ? got[m] : null]),
      );
      await store.putSnapshot(p.id, dayOf(now), values, now);
      result.updated++;
    } catch (err) {
      result.failed++;
      const reason = err instanceof ProfileFetchError ? err.message : 'Update failed';
      await store.setError(p.id, reason, now).catch(() => undefined);
    }
  }
  return result;
}
