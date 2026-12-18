/**
 * The analytics store for this request (ADR-075): Neon when DATABASE_URL is set, otherwise none,
 * and analytics quietly do nothing. Server only.
 */
import { createNeonStore } from '@core/analytics/neonStore';
import type { Store } from '@core/analytics/store';
import { privateSettings } from './private';

let cached: { url: string; store: Store } | null = null;

export function analyticsStore(): Store | null {
  const url = privateSettings().analytics.databaseUrl?.trim();
  if (!url) return null;
  if (cached?.url !== url) cached = { url, store: createNeonStore(url) };
  return cached.store;
}
