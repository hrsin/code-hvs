/**
 * The analytics store for this request (ADR-075): Neon when DATABASE_URL is set, otherwise none,
 * and analytics quietly do nothing. Server only.
 */
import { createNeonStore } from '@core/analytics/neonStore';
import type { Store } from '@core/analytics/store';
import { createNeonHoursStore } from '@core/hours/neonStore';
import type { HoursStore } from '@core/hours/store';
import { createNeonProfileStore } from '@core/profiles/neonStore';
import type { ProfileStore } from '@core/profiles/store';
import { createNeonSettingsStore } from '@core/settings/neonStore';
import type { SettingsStore } from '@core/settings/store';
import { privateSettings } from './private';

let cached: { url: string; store: Store } | null = null;

export function analyticsStore(): Store | null {
  const url = privateSettings().analytics.databaseUrl?.trim();
  if (!url) return null;
  if (cached?.url !== url) cached = { url, store: createNeonStore(url) };
  return cached.store;
}

let cachedProfiles: { url: string; store: ProfileStore } | null = null;

/** The lab profiles store (ADR-076): the same database, or none when it isn't set up. */
export function profileStore(): ProfileStore | null {
  const url = privateSettings().analytics.databaseUrl?.trim();
  if (!url) return null;
  if (cachedProfiles?.url !== url) cachedProfiles = { url, store: createNeonProfileStore(url) };
  return cachedProfiles.store;
}

let cachedHours: { url: string; store: HoursStore } | null = null;

/** The daily hours store (ADR-077): the same database, or none when it isn't set up. */
export function hoursStore(): HoursStore | null {
  const url = privateSettings().analytics.databaseUrl?.trim();
  if (!url) return null;
  if (cachedHours?.url !== url) cachedHours = { url, store: createNeonHoursStore(url) };
  return cachedHours.store;
}

let cachedSettings: { url: string; store: SettingsStore } | null = null;

/** The site settings store (ADR-096): the same database, or none when it isn't set up. */
export function settingsStore(): SettingsStore | null {
  const url = privateSettings().analytics.databaseUrl?.trim();
  if (!url) return null;
  if (cachedSettings?.url !== url) cachedSettings = { url, store: createNeonSettingsStore(url) };
  return cachedSettings.store;
}
