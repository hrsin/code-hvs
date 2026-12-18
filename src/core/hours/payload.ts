/**
 * What `GET /api/activity` serves (ADR-077): hours per day per kind for the owner's last 366 days,
 * and the names of the kinds that have any. Public and read-only.
 */
import { z } from '@core/zod';
import type { HoursStore } from './store';
import { ownerToday } from './forms';
import type { Kind } from './types';

export interface HoursPayload {
  kinds: Kind[];
  days: ({ date: string } & Record<string, number | string>)[];
}

export const EMPTY_PAYLOAD: HoursPayload = { kinds: [], days: [] };
export const PAYLOAD_DAYS = 366;

const id = z
  .string()
  .regex(/^[a-z0-9-]{1,24}$/)
  .refine((v) => v !== 'all' && v !== 'github' && v !== 'date');
const schema = z.object({
  kinds: z.array(z.object({ id, name: z.string().min(1).max(24) })).max(50),
  days: z
    .array(
      z
        .object({ date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/) })
        .catchall(z.number().min(0).max(24)),
    )
    .max(400),
});

export function parseHoursPayload(json: unknown): HoursPayload | null {
  const r = schema.safeParse(json);
  return r.success ? (r.data as HoursPayload) : null;
}

export async function hoursPayload(store: HoursStore | null, now: number): Promise<HoursPayload> {
  if (!store) return EMPTY_PAYLOAD;
  const today = ownerToday(now);
  const from = new Date(Date.parse(`${today}T00:00:00Z`) - (PAYLOAD_DAYS - 1) * 864e5)
    .toISOString()
    .slice(0, 10);
  const [kinds, entries] = await Promise.all([store.kinds(), store.entries(from)]);
  const days = new Map<string, HoursPayload['days'][number]>();
  for (const e of entries) {
    const row = days.get(e.day) ?? { date: e.day };
    row[e.kind] = e.hours;
    days.set(e.day, row);
  }
  const used = new Set(entries.map((e) => e.kind));
  return { kinds: kinds.filter((k) => used.has(k.id)), days: [...days.values()] };
}
