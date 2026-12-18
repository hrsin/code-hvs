/** The production profile store (ADR-076): the same Neon database as analytics (ADR-075). */
import { neon } from '@neondatabase/serverless';
import type { ProfileStore } from './store';
import type { Kind, Profile, Values } from './types';

export type Query = (text: string, params?: unknown[]) => Promise<Record<string, unknown>[]>;

export function createNeonProfileStore(url: string): ProfileStore {
  const sql = neon(url);
  return createSqlProfileStore(
    (text, params) => sql.query(text, params) as Promise<Record<string, unknown>[]>,
  );
}

const COLUMNS = 'id, name, link, kind, username, metrics, last_error, updated_at';

const toProfile = (r: Record<string, unknown>): Profile => ({
  id: Number(r.id),
  name: String(r.name),
  link: String(r.link),
  kind: r.kind as Kind,
  username: (r.username as string | null) ?? null,
  metrics: (r.metrics as string[]) ?? [],
  lastError: (r.last_error as string | null) ?? null,
  updatedAt: r.updated_at ? new Date(r.updated_at as string).getTime() : null,
});

export function createSqlProfileStore(q: Query): ProfileStore {
  return {
    async list() {
      return (await q(`select ${COLUMNS} from profiles order by id`)).map(toProfile);
    },
    async get(id) {
      const [row] = await q(`select ${COLUMNS} from profiles where id = $1`, [id]);
      return row ? toProfile(row) : null;
    },
    async create(p) {
      const [row] = await q(
        `insert into profiles (name, link, kind, username, metrics)
         values ($1, $2, $3, $4, $5::jsonb) returning id`,
        [p.name, p.link, p.kind, p.username, JSON.stringify(p.metrics)],
      );
      return Number(row!.id);
    },
    async update(id, p) {
      await q(
        `update profiles set name = $2, link = $3, kind = $4, username = $5, metrics = $6::jsonb
         where id = $1`,
        [id, p.name, p.link, p.kind, p.username, JSON.stringify(p.metrics)],
      );
    },
    async remove(id) {
      await q(`delete from profiles where id = $1`, [id]); // snapshots go by cascade
    },
    async putSnapshot(id, day, values, now) {
      await q(
        `with up as (
           insert into profile_snapshots (profile_id, day, vals)
           select id, $2::date, $3::jsonb from profiles where id = $1
           on conflict (profile_id, day) do update set vals = excluded.vals
           returning profile_id)
         update profiles set last_error = null, updated_at = $4
         where id in (select profile_id from up)`,
        [id, day, JSON.stringify(values), new Date(now).toISOString()],
      );
    },
    async setError(id, message) {
      await q(`update profiles set last_error = $2 where id = $1`, [id, message]);
    },
    async snapshots(id) {
      return (
        await q(
          `select to_char(day, 'YYYY-MM-DD') as day, vals from profile_snapshots where profile_id = $1 order by day`,
          [id],
        )
      ).map((r) => ({ day: String(r.day), values: r.vals as Values }));
    },
    async seedIfEmpty(seeds) {
      await q(
        // once ever: the marker row's key makes a second, simultaneous first visit add nothing,
        // and an owner who removes every profile doesn't get the seeds back
        `with m as (insert into profile_meta (k) values ('seeded') on conflict do nothing returning 1)
         insert into profiles (name, link, kind, username, metrics)
         select s->>'name', s->>'link', s->>'kind', s->>'username', s->'metrics'
         from jsonb_array_elements($1::jsonb) with ordinality as t(s, n)
         where exists (select 1 from m)
         order by n`,
        [JSON.stringify(seeds)],
      );
    },
  };
}
