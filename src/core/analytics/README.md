# `src/core/analytics/`

The site's own visit counter (ADR-075), framework-free. The rules here are the promises on
`/privacy`: change both together.

| File            | What                                                                                                              |
| --------------- | ----------------------------------------------------------------------------------------------------------------- |
| `events.ts`     | What a browser may send (zod), bot check, device class, `cleanEvent` (referrer to site name, country, continent). |
| `continents.ts` | Country code to continent.                                                                                        |
| `periods.ts`    | ISO weeks and months in UTC; the month a week belongs to (its Thursday).                                          |
| `summary.ts`    | `Summary`, `summarize` (raw events to counts), `mergeSummaries`, speed buckets, the heat-map grid.                |
| `store.ts`      | The `Store` interface, and a memory store with the same rules (tests).                                            |
| `schema.ts`     | The Postgres tables; `npm run db:setup` runs it.                                                                  |
| `neonStore.ts`  | The Neon store; each close (week or month) is one SQL statement, so it is all or nothing.                         |
| `collect.ts`    | `handleCollect`: size, rate and daily caps, bots, unknown views; never a 5xx.                                     |
| `rollup.ts`     | `runRollup`: closes finished weeks (summary written, raw deleted) and finished months (weeks merged).             |
| `dashboard.ts`  | `buildDashboard` and `heatmapCells` for the lab page.                                                             |
| `client.ts`     | Browser rules: when to send, the visitor's choice, the owner flag, the batching sender.                           |
