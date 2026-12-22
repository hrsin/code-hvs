import { useSyncExternalStore } from 'react';
import { THEME_INK, THEME_KEY } from '@core/city/theme';

// Day (as a first visit starts) or night: one flag, kept on <html data-theme> (the overlay's CSS reads it) and in localStorage.

const listeners = new Set<() => void>();

const read = (): boolean => {
  try {
    return localStorage.getItem(THEME_KEY) !== 'night';
  } catch {
    return true; // storage blocked
  }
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
