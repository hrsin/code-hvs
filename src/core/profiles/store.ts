/**
 * Where profiles and their daily snapshots live (ADR-076). The memory store is for tests and has
 * the same rules as the Neon store: one snapshot per profile per day, latest wins; a stored
 * snapshot clears the last error; removing a profile removes its snapshots.
 */
import type { Profile, ProfileInput, Snapshot, Values } from './types';

export interface ProfileStore {
  list(): Promise<Profile[]>;
  get(id: number): Promise<Profile | null>;
  create(p: ProfileInput): Promise<number>;
  update(id: number, p: ProfileInput): Promise<void>;
  remove(id: number): Promise<void>;
  putSnapshot(id: number, day: string, values: Values, now: number): Promise<void>;
  setError(id: number, message: string | null, now: number): Promise<void>;
  /** By day, oldest first. */
  snapshots(id: number): Promise<Snapshot[]>;
  /** Adds the seeds once ever, if there are no profiles then. */
  seedIfEmpty(seeds: ProfileInput[]): Promise<void>;
}

export function createMemoryProfileStore(): ProfileStore {
  const profiles = new Map<number, Profile>();
  const snaps = new Map<number, Map<string, Values>>();
  let next = 1;
  let seeded = false;
  const copy = (p: Profile): Profile => ({ ...p, metrics: [...p.metrics] });

  const store: ProfileStore = {
    async list() {
      return [...profiles.values()].map(copy);
    },
    async get(id) {
      const p = profiles.get(id);
      return p ? copy(p) : null;
    },
    async create(p) {
      const id = next++;
      profiles.set(id, { ...p, metrics: [...p.metrics], id, lastError: null, updatedAt: null });
      return id;
    },
    async update(id, p) {
      const old = profiles.get(id);
      if (old) profiles.set(id, { ...old, ...p, metrics: [...p.metrics], id });
    },
    async remove(id) {
      profiles.delete(id);
      snaps.delete(id);
    },
    async putSnapshot(id, day, values, now) {
      const p = profiles.get(id);
      if (!p) return;
      if (!snaps.has(id)) snaps.set(id, new Map());
      snaps.get(id)!.set(day, { ...values });
      profiles.set(id, { ...p, lastError: null, updatedAt: now });
    },
    async setError(id, message) {
      const p = profiles.get(id);
      if (p) profiles.set(id, { ...p, lastError: message });
    },
    async snapshots(id) {
      return [...(snaps.get(id) ?? new Map<string, Values>())]
        .sort(([a], [b]) => (a < b ? -1 : 1))
        .map(([day, values]) => ({ day, values: { ...values } }));
    },
    async seedIfEmpty(seeds) {
      if (seeded) return;
      seeded = true;
      if (profiles.size === 0) for (const s of seeds) await store.create(s);
    },
  };
  return store;
}
