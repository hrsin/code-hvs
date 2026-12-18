/**
 * Where the owner's hours live (ADR-077). The memory store is for tests and has the Neon store's
 * rules: one row per day per kind; null in `setDay` removes that kind's hours for the day (kinds
 * left out are untouched); hours for an unknown kind are ignored; removing a kind removes its hours.
 */
import type { DayHours, Entry, Kind } from './types';

export interface HoursStore {
  /** In the order they were added. */
  kinds(): Promise<Kind[]>;
  addKind(k: Kind): Promise<void>;
  removeKind(id: string): Promise<void>;
  /** Adds the seeds once ever, if there are no kinds then. */
  seedKindsOnce(seeds: Kind[]): Promise<void>;
  /** Every kind's hours that day; null = not recorded. */
  day(day: string): Promise<DayHours>;
  setDay(day: string, hours: DayHours): Promise<void>;
  /** From `fromDay` on, by day then kind order. */
  entries(fromDay: string): Promise<Entry[]>;
}

export function createMemoryHoursStore(): HoursStore {
  let kinds: Kind[] = [];
  const hours = new Map<string, number>(); // `${day}|${kind}`
  let seeded = false;
  const key = (day: string, kind: string) => `${day}|${kind}`;

  const store: HoursStore = {
    async kinds() {
      return kinds.map((k) => ({ ...k }));
    },
    async addKind(k) {
      if (!kinds.some((x) => x.id === k.id)) kinds.push({ ...k });
    },
    async removeKind(id) {
      kinds = kinds.filter((k) => k.id !== id);
      for (const k of [...hours.keys()]) if (k.endsWith(`|${id}`)) hours.delete(k);
    },
    async seedKindsOnce(seeds) {
      if (seeded) return;
      seeded = true;
      if (kinds.length === 0) for (const s of seeds) await store.addKind(s);
    },
    async day(day) {
      return Object.fromEntries(kinds.map((k) => [k.id, hours.get(key(day, k.id)) ?? null]));
    },
    async setDay(day, values) {
      for (const [kind, v] of Object.entries(values)) {
        if (!kinds.some((k) => k.id === kind)) continue;
        if (v === null) hours.delete(key(day, kind));
        else hours.set(key(day, kind), v);
      }
    },
    async entries(fromDay) {
      const order = new Map(kinds.map((k, i) => [k.id, i]));
      return [...hours]
        .map(([k, h]) => {
          const [day, kind] = k.split('|') as [string, string];
          return { day, kind, hours: h };
        })
        .filter((e) => e.day >= fromDay && order.has(e.kind))
        .sort((a, b) =>
          a.day === b.day ? order.get(a.kind)! - order.get(b.kind)! : a.day < b.day ? -1 : 1,
        );
    },
  };
  return store;
}
