import { useSyncExternalStore } from 'react';

// Day or night: one flag, kept on <html data-theme> (the overlay's CSS reads it) and in localStorage.

const KEY = 'neon-deck:theme';
const INK = { day: '#eef2f5', night: '#05040a' };
const listeners = new Set<() => void>();

const read = (): boolean => {
  try {
    return localStorage.getItem(KEY) === 'day';
  } catch {
    return false; // storage blocked: night, as designed
  }
};
let day = read();

const show = () => {
  document.documentElement.dataset.theme = day ? 'day' : 'night';
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute('content', day ? INK.day : INK.night);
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
    localStorage.setItem(KEY, next ? 'day' : 'night');
  } catch {
    /* not remembered, still applied */
  }
}

export const useDay = () =>
  useSyncExternalStore((l) => {
    listeners.add(l);
    return () => void listeners.delete(l);
  }, isDay);
