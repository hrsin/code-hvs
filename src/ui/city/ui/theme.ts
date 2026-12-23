import { useSyncExternalStore } from 'react';
import { resolveTheme, THEME_INK, THEME_KEY } from '@core/city/theme';

// Day or night (a first visit starts as the site's default, ADR-096): one flag, kept on <html data-theme> (the overlay's CSS reads it) and in localStorage.

const listeners = new Set<() => void>();

const read = (): boolean => {
  let chosen: string | null = null;
  try {
    chosen = localStorage.getItem(THEME_KEY);
  } catch {
    /* storage blocked */
  }
  return resolveTheme(chosen, document.documentElement.dataset.defaultTheme) === 'day';
};
let day = read();

const show = () => {
  document.documentElement.dataset.theme = day ? 'day' : 'night';
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute('content', day ? THEME_INK.day : THEME_INK.night);
};
show();

export const isDay = () => day;

/** Once the site's default has arrived (CityLayout): take it, unless the visitor has chosen. */
export const readDefault = () => setDay(read());

/** Restyle the overlay. */
export function setDay(next: boolean): void {
  if (next === day) return;
  day = next;
  show();
  listeners.forEach((l) => l());
}

/** Remember the choice for the next visit. */
export function saveDay(next: boolean): void {
  try {
    localStorage.setItem(THEME_KEY, next ? 'day' : 'night');
  } catch {
    /* not remembered, still applied */
  }
}

export const useDay = () =>
  useSyncExternalStore((l) => {
    listeners.add(l);
    return () => void listeners.delete(l);
  }, isDay);
