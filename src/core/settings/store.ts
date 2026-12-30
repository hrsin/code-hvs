/** Where the site's settings live (ADR-096). The memory store is for tests. */
import type { CityMood } from '../city/theme';

export interface SettingsStore {
  /** The default time of day, or null when none was ever saved. */
  theme(): Promise<CityMood | null>;
  setTheme(theme: CityMood): Promise<void>;
}

export function createMemorySettingsStore(): SettingsStore {
  let theme: CityMood | null = null;
  return {
    async theme() {
      return theme;
    },
    async setTheme(next) {
      theme = next;
    },
  };
}
