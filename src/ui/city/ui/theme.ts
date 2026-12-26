import { useSyncExternalStore } from 'react';
import {
  DEFAULT_THEME,
  resolveMood,
  THEME_INK,
  THEME_KEY,
  themeOf,
  type CityMood,
} from '@core/city/theme';

// The time of day (a first visit starts as the site's default, ADR-096), kept in localStorage. The city has three of
// them; the page wears day or night (<html data-theme>, which the overlay's CSS reads), and at dusk it wears night.

const listeners = new Set<() => void>();
const listen = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};

const read = (): CityMood => {
  if (typeof document === 'undefined') return DEFAULT_THEME; // the first screens made on the server
  let chosen: string | null = null;
  try {
    chosen = localStorage.getItem(THEME_KEY);
  } catch {
    /* storage blocked */
  }
  return resolveMood(chosen, document.documentElement.dataset.defaultTheme);
};
let mood = read();

const show = () => {
  if (typeof document === 'undefined') return;
  const theme = themeOf(mood);
  Object.assign(document.documentElement.dataset, { theme, mood });
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEME_INK[theme]);
};
show();

export const currentMood = () => mood;
export const isDay = () => mood === 'day';

/** Once the site's default has arrived (CityLayout): take it, unless the visitor has chosen. */
export const readDefault = () => setMood(read());

/** Restyle the overlay. */
export function setMood(next: CityMood): void {
  if (next === mood) return;
  mood = next;
  show();
  listeners.forEach((l) => l());
}

/** Remember the choice for the next visit. */
export function saveMood(next: CityMood): void {
  try {
    localStorage.setItem(THEME_KEY, next);
  } catch {
    /* not remembered, still applied */
  }
}

export const useDay = () => useSyncExternalStore(listen, isDay, isDay);
export const useMood = () => useSyncExternalStore(listen, currentMood, currentMood);
