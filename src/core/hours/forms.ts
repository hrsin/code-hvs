/** Checks the lab's hours forms (ADR-077). Anything doubtful is refused whole. */
import {
  FIRST_DAY,
  HOURS_TIME_ZONE,
  MAX_KINDS,
  RESERVED_IDS,
  type DayHours,
  type Kind,
} from './types';

const dayFormat = new Intl.DateTimeFormat('en-CA', {
  timeZone: HOURS_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

export const ownerToday = (now: number): string => dayFormat.format(now);

export function isDay(s: string, today: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const t = Date.parse(`${s}T00:00:00Z`);
  if (Number.isNaN(t) || new Date(t).toISOString().slice(0, 10) !== s) return false; // 2026-02-30
  return s >= FIRST_DAY && s <= today;
}

const HOURS = /^\d{1,2}(\.\d{1,2})?$/;

export function parseHoursForm(form: Record<string, string>, kinds: Kind[]): DayHours | null {
  const out: DayHours = {};
  let total = 0;
  for (const k of kinds) {
    const field = form[`h:${k.id}`];
    if (field === undefined) continue; // a form opened before this kind existed: leave it alone
    const raw = field.trim();
    if (raw === '') {
      out[k.id] = null;
      continue;
    }
    const n = Number(raw);
    if (!HOURS.test(raw) || n > 24 || (n * 4) % 1 !== 0) return null;
    out[k.id] = n;
    total += n;
  }
  return total <= 24 ? out : null;
}

export const kindId = (name: string): string =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

export function parseKindForm(form: Record<string, string>, existing: Kind[]): Kind | null {
  const name = (form.name ?? '').trim();
  const id = kindId(name);
  if (!name || name.length > 24 || !id || id.length > 24) return null;
  if (RESERVED_IDS.includes(id) || existing.some((k) => k.id === id)) return null;
  if (existing.length >= MAX_KINDS) return null;
  return { id, name };
}

/** The chart's hour kinds, added once ever (ADR-077). */
export const SEED_KINDS: Kind[] = [
  { id: 'coding', name: 'Coding' },
  { id: 'gaming', name: 'Gaming' },
  { id: 'youtube', name: 'YouTube' },
  { id: 'socials', name: 'Socials' },
  { id: 'relaxing', name: 'Relaxing' },
];
