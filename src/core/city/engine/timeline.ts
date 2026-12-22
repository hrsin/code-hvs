// The scroll timeline, in "screens" (1 unit = one viewport of scrolling). It alternates holds
// (the camera rests at a station while its section is on screen) with flights between them.
// Pure data + maths: the React layer reads it for page length and section windows.

import { damp, smoothstep, easeInOut } from './util';

export type SectionId = 'hero' | 'about' | 'projects' | 'skills' | 'contact';
export const SECTION_IDS: SectionId[] = ['hero', 'about', 'projects', 'skills', 'contact'];

const HOLDS = [1.0, 1.3, 1.5, 1.3, 1.7];
const FLIGHTS = [2.6, 1.9, 1.7, 1.9]; // the first is the dive to the metro and the climb up the first tower

export interface Window {
  start: number;
  end: number;
}

export const HOLD_WINDOWS: Window[] = [];
export const FLIGHT_WINDOWS: Window[] = [];
let acc = 0;
for (let i = 0; i < HOLDS.length; i++) {
  HOLD_WINDOWS.push({ start: acc, end: acc + HOLDS[i] });
  acc += HOLDS[i];
  if (i < FLIGHTS.length) {
    FLIGHT_WINDOWS.push({ start: acc, end: acc + FLIGHTS[i] });
    acc += FLIGHTS[i];
  }
}
export const TOTAL = acc;

export interface TimelineSample {
  /** Station index the camera is at or leaving. */
  from: number;
  /** Station index the camera is heading to (== from during a hold). */
  to: number;
  /** 0..1 eased progress of the flight (0 during a hold). */
  flight: number;
  /** 0..1 progress through the current hold (0 during a flight). */
  hold: number;
}

export function sample(T: number): TimelineSample {
  for (let i = 0; i < HOLD_WINDOWS.length; i++) {
    const h = HOLD_WINDOWS[i];
    if (T <= h.end || i === HOLD_WINDOWS.length - 1) {
      if (T >= h.start || i === 0)
        return {
          from: i,
          to: i,
          flight: 0,
          hold: Math.max(0, Math.min(1, (T - h.start) / (h.end - h.start))),
        };
    }
    const f = FLIGHT_WINDOWS[i];
    if (f && T > f.start && T < f.end)
      return { from: i, to: i + 1, flight: easeInOut((T - f.start) / (f.end - f.start)), hold: 0 };
  }
  return { from: 0, to: 0, flight: 0, hold: 0 };
}

/** How visible each section's panel is at timeline position T (fades around its hold). */
export function sectionOpacity(i: number, T: number): number {
  const h = HOLD_WINDOWS[i];
  const fadeIn = i === 0 ? 1 : smoothstep(h.start - 0.45, h.start + 0.05, T);
  const fadeOut = i === HOLD_WINDOWS.length - 1 ? 1 : 1 - smoothstep(h.end - 0.05, h.end + 0.45, T);
  return fadeIn * fadeOut;
}

/** Timeline position at the middle of a section's hold (where "jump to section" scrolls). */
export function sectionAnchor(i: number): number {
  const h = HOLD_WINDOWS[i];
  return i === 0 ? 0 : h.start + (h.end - h.start) * 0.35;
}

/** How visible every section is at T, written into `out`. Returns the one to call the current section. */
export function readSections(T: number, out: number[]): number {
  let active = 0;
  let best = -1;
  for (let i = 0; i < SECTION_IDS.length; i++) {
    out[i] = sectionOpacity(i, T);
    if (out[i] > best) {
      best = out[i];
      active = i;
    }
  }
  if (best >= 0.05) return active;
  // Mid-flight no panel is up: the rail shows the destination once past halfway.
  const s = sample(T);
  return s.flight > 0.5 ? s.to : s.from;
}

/** One frame of the flight, in timeline units: eases after the page, at a limited speed unless it is far behind. */
export function flyStep(current: number, target: number, dt: number): number {
  const next = current + (target - current) * damp(3.2, dt);
  const maxRate = Math.abs(target - next) > 4 ? Infinity : 2.6; // timeline units per second
  const step = Math.sign(next - current) * Math.min(Math.abs(next - current), maxRate * dt);
  return Math.abs(target - current - step) < 1e-4 ? target : current + step;
}
