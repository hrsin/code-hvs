# `src/core/hours/`

The owner's daily hours (ADR-077), framework-free: entered at `/lab/hours`, served by
`GET /api/activity`, drawn by the About page chart (`src/core/city/about/pulse/activity.ts`).

| File           | What                                                                                        |
| -------------- | ------------------------------------------------------------------------------------------- |
| `types.ts`     | `Kind`, `DayHours`, `Entry`, the time zone, the first day, the kind limit and reserved ids. |
| `forms.ts`     | `ownerToday`, `isDay`, the day and new-kind form checks, the five starting kinds.           |
| `store.ts`     | The `HoursStore` interface and a memory store with the same rules (tests).                  |
| `schema.ts`    | The Postgres tables; `npm run db:setup` runs them, `npm run db:sql` prints them.            |
| `neonStore.ts` | The Neon store, in the analytics database.                                                  |
| `payload.ts`   | What `/api/activity` serves (last 366 days, kinds with hours) and its check in the page.    |
| `recent.ts`    | The lab's "last 14 days" list.                                                              |
| `action.ts`    | `handleHoursAction`: the lab forms (save a day, add a kind, remove a kind).                 |
