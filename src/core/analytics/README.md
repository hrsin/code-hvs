# `src/core/analytics/`

The site's own visit counter (ADR-075), framework-free. The rules here are the promises on
`/privacy`: change both together.

| File               | What                                                                                                                |
| ------------------ | ------------------------------------------------------------------------------------------------------------------- |
| `events.ts`        | What a browser may send (zod), bot check, device class, `cleanEvent` (referrer to site name, country, continent).   |
| `continents.ts`    | Country code to continent.                                                                                          |
| `channels.ts`      | One channel per visit from UTM tags or the referrer (ADR-079).                                                      |
| `links.ts`         | Which clicked links count as conversions or outbound clicks; scroll depth (ADR-079).                                |
| `periods.ts`       | ISO weeks and months in UTC; the month a week belongs to (its Thursday).                                            |
| `summary.ts`       | `Summary`, `summarize` (raw events to counts), `mergeSummaries`, speed buckets, the heat-map grid.                  |
| `store.ts`         | The `Store` interface, and a memory store with the same rules (tests).                                              |
| `schema.ts`        | The Postgres tables; `npm run db:setup` runs it.                                                                    |
| `neonStore.ts`     | The Neon store; each close (week or month) is one SQL statement, so it is all or nothing.                           |
| `collect.ts`       | `handleCollect`: size, rate and daily caps, bots, unknown views; never a 5xx.                                       |
| `rollup.ts`        | `runRollup`: closes finished weeks (summary written, raw deleted) and finished months (weeks merged).               |
| `dashboard.ts`     | `buildDashboard` and `heatmapCells` for the lab page.                                                               |
| `visitDevices.ts`  | Visits by phone, tablet, laptop, large screen or computer; the laptop split is a guess from screen width (ADR-114). |
| `visitSeries.ts`   | The visits graph's 7 days, 5 weeks and 6 months, from the daily totals; gaps are null (ADR-113).                    |
| `dashboardMore.ts` | Conversions, sources, landings, engagement, scroll and errors for the dashboard (ADR-079).                          |
| `insights.ts`      | The dashboard's plain-language notes: fixed rules over the figures (ADR-079).                                       |
| `csv.ts`           | The analytics as CSV rows for the lab export, with formula-safe cells (ADR-080).                                    |
| `sample.ts`        | Seeded made-up visits for `?sample=1` in `astro dev` only (ADR-079).                                                |
| `client.ts`        | Browser rules: when to send, the visitor's choice, the owner flag, the batching sender.                             |
| `cityEvent.ts`     | One load of the 3D city as the browser reports it: every stage's exact start and end, and the bounds (ADR-120).     |
| `cityLoad.ts`      | Decides what a load reports: timings, "left before it appeared", or nothing (hidden tab, no 3D).                    |
| `cityLoads.ts`     | City loads in a summary: fixed histogram buckets by device, merging, reading old summaries.                         |
| `cityFigures.ts`   | Medians for the lab card and the CSV; null below `MIN_LOADS` readings.                                              |
| `sampleCity.ts`    | Made-up city loads for the sample data.                                                                             |
