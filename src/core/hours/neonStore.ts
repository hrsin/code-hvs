/** The production hours store (ADR-077): the same Neon database as analytics and profiles. */
import { neon } from '@neondatabase/serverless';
import type { HoursStore } from './store';
import type { Kind } from './types';

export type Query = (text: string, params?: unknown[]) => Promise<Record<string, unknown>[]>;

export function createNeonHoursStore(url: string): HoursStore {
  const sql = neon(url);
  return createSqlHoursStore(
    (text, params) => sql.query(text, params) as Promise<Record<string, unknown>[]>,
  );
}

export function createSqlHoursStore(q: Query): HoursStore {
  const kinds = async (): Promise<Kind[]> =>
    (await q(`select id, name from hour_kinds order by position`)).map((r) => ({
      id: String(r.id),
      name: String(r.name),
    }));
  return {
    kinds,
    async addKind(k) {
      await q(`insert into hour_kinds (id, name) values ($1, $2) on conflict do nothing`, [
        k.id,
        k.name,
      ]);
    },
    async removeKind(id) {
      await q(`delete from hour_kinds where id = $1`, [id]); // hours go by cascade
    },
    async seedKindsOnce(seeds) {
      await q(
        `with m as (insert into hour_meta (k) values ('seeded') on conflict do nothing returning 1)
         insert into hour_kinds (id, name)
         select s->>'id', s->>'name' from jsonb_array_elements($1::jsonb) with ordinality as t(s, n)
         where exists (select 1 from m) and not exists (select 1 from hour_kinds)
         order by n`,
        [JSON.stringify(seeds)],
      );
    },
    async day(day) {
      const rows = await q(
        `select k.id, e.hours::float8 as hours from hour_kinds k
         left join hour_entries e on e.kind = k.id and e.day = $1::date order by k.position`,
        [day],
      );
      return Object.fromEntries(
        rows.map((r) => [String(r.id), r.hours === null ? null : Number(r.hours)]),
      );
    },
    async setDay(day, values) {
      const set = Object.fromEntries(Object.entries(values).filter(([, v]) => v !== null));
      const clear = Object.entries(values).flatMap(([k, v]) => (v === null ? [k] : []));
      // one statement: the blanks go and the numbers land together, unknown kinds ignored
      await q(
        `with del as (delete from hour_entries where day = $1::date and kind = any($2::text[]))
         insert into hour_entries (day, kind, hours)
         select $1::date, j.key, j.value::numeric from jsonb_each_text($3::jsonb) j
         where j.key in (select id from hour_kinds)
         on conflict (day, kind) do update set hours = excluded.hours`,
        [day, clear, JSON.stringify(set)],
      );
    },
    async entries(fromDay) {
      return (
        await q(
          `select to_char(e.day, 'YYYY-MM-DD') as day, e.kind, e.hours::float8 as hours
           from hour_entries e join hour_kinds k on k.id = e.kind
           where e.day >= $1::date order by e.day, k.position`,
          [fromDay],
        )
      ).map((r) => ({ day: String(r.day), kind: String(r.kind), hours: Number(r.hours) }));
    },
  };
}
