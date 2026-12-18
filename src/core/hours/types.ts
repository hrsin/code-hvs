/** Daily hours (ADR-077): the owner's hours per kind per day, shown on the About page chart. */
export interface Kind {
  id: string;
  name: string;
}

/** A day's hours by kind id; null = not recorded. */
export type DayHours = Record<string, number | null>;

export interface Entry {
  day: string;
  kind: string;
  hours: number;
}

/** The owner's day starts at midnight here (lab default and "no future days"). */
export const HOURS_TIME_ZONE = 'Asia/Kolkata';
export const FIRST_DAY = '2020-01-01';
export const MAX_KINDS = 12;
/** Ids the chart's rows already use for their own columns: never a kind's id. */
export const RESERVED_IDS = ['github', 'all', 'date'];
