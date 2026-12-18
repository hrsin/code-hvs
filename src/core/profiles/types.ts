/**
 * Lab profiles (ADR-076): the owner's GitHub, LeetCode, Stack Overflow, Codeforces, dev.to and by-hand numbers over time. A profile
 * is data (a database row); a kind is code (one fetcher each).
 */
export const KINDS = [
  'github',
  'leetcode',
  'stackoverflow',
  'codeforces',
  'devto',
  'manual',
] as const;
export type Kind = (typeof KINDS)[number];
export type AutoKind = Exclude<Kind, 'manual'>;

/** The numbers each automatic kind reads, in display order. */
export const KIND_METRICS: Record<AutoKind, readonly string[]> = {
  github: ['followers', 'repos', 'stars', 'contributions'],
  leetcode: ['solved', 'easy', 'medium', 'hard', 'ranking', 'contestRating'],
  stackoverflow: ['reputation', 'answers', 'questions', 'gold', 'silver', 'bronze'],
  // No rank: it is text ("expert"), and profile values are numbers only.
  codeforces: ['rating', 'maxRating', 'contests', 'solved'],
  devto: ['articles', 'reactions', 'comments'],
};

export interface Profile {
  id: number;
  name: string;
  link: string;
  kind: Kind;
  /** Automatic kinds only. */
  username: string | null;
  metrics: string[];
  lastError: string | null;
  updatedAt: number | null;
}

/** A missing number is null, never 0. */
export type Values = Record<string, number | null>;

export interface Snapshot {
  /** UTC day, YYYY-MM-DD. */
  day: string;
  values: Values;
}

export type ProfileInput = Omit<Profile, 'id' | 'lastError' | 'updatedAt'>;

export const dayOf = (ms: number): string => new Date(ms).toISOString().slice(0, 10);
