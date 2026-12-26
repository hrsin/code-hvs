/**
 * Visits by kind of device (ADR-114). A browser says phone, tablet or computer, never laptop or
 * PC, so that split is an estimate from the width of the screen (not of the window). The server
 * keeps the class, not the width. Apart from `Device`, which the heat map keys its clicks by.
 */
import type { Device } from './events';
import type { Summary } from './summary';

export const SCREEN_CLASSES = ['laptop', 'large'] as const;
export type ScreenClass = (typeof SCREEN_CLASSES)[number];

/** `computer`: a computer that sent no screen size (a page opened before it was asked for). */
export const VISIT_DEVICES = ['phone', 'tablet', 'laptop', 'large', 'computer'] as const;
export type VisitDevice = (typeof VISIT_DEVICES)[number];

export const VISIT_DEVICE_NAMES: Record<VisitDevice, string> = {
  phone: 'Phone',
  tablet: 'Tablet',
  laptop: 'Laptop',
  large: 'Large screen',
  computer: 'Computer',
};

/**
 * Screens this wide (CSS px) or wider count as large. Laptops report less after their usual
 * scaling (1280 to 1728); a full-HD monitor, which is rarely scaled, reports 1920.
 */
export const LARGE_SCREEN_MIN = 1920;

/** Null when the width is missing or makes no sense. */
export const screenClass = (width: number | undefined): ScreenClass | null =>
  width === undefined || !(width > 0) ? null : width >= LARGE_SCREEN_MIN ? 'large' : 'laptop';

export const visitDevice = (device: Device, screen: ScreenClass | undefined): VisitDevice =>
  device === 'desktop' ? (screen ?? 'computer') : device;

export interface VisitDevices {
  counts: Record<VisitDevice, number>;
  total: number;
  /** The first day counted by device, when the range has visits from before it; else null. */
  since: string | null;
}

/**
 * The range's visits by device. `first`: the range's first day, or null for everything. `days`:
 * daily totals; `visits`: all the range's visits, for what is older than daily totals.
 */
export function visitsByDevice(input: {
  byDay: Summary['visitDevices'];
  days: Summary['days'];
  first: string | null;
  /** Null when `days` holds every visit of the range. */
  visits: number | null;
}): VisitDevices {
  const { byDay, days, first, visits } = input;
  const inRange = (day: string) => first === null || day >= first;
  const counts: Record<VisitDevice, number> = {
    phone: 0,
    tablet: 0,
    laptop: 0,
    large: 0,
    computer: 0,
  };
  for (const [day, row] of Object.entries(byDay))
    if (inRange(day)) for (const k of VISIT_DEVICES) counts[k] += row[k] ?? 0;
  const total = VISIT_DEVICES.reduce((n, k) => n + counts[k], 0);

  const start = Object.keys(byDay).sort()[0];
  const missed =
    start !== undefined &&
    (Object.entries(days).some(([k, d]) => inRange(k) && k < start && d.visits > 0) ||
      (visits !== null && visits > total));
  return { counts, total, since: missed && (first === null || start > first) ? start : null };
}
