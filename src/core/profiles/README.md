# `src/core/profiles/`

The lab's profile tracker (ADR-076), framework-free. A profile is data (a database row); a kind
is code (one reader each).

| File               | What                                                                                          |
| ------------------ | --------------------------------------------------------------------------------------------- |
| `types.ts`         | `Profile`, `Snapshot`, `Values`, the kinds and their metric names, `dayOf`.                   |
| `forms.ts`         | Checks the add/edit and enter-numbers forms; the three starting profiles.                     |
| `fetch.ts`         | Shared request rules (User-Agent, 8 s limit) and `ProfileFetchError`, a reason safe to show.  |
| `github.ts`        | GitHub: followers, repos, stars on own repos (API), past-year contributions (calendar page).  |
| `leetcode.ts`      | LeetCode through its unofficial GraphQL: solved by difficulty, ranking, contest rating.       |
| `stackoverflow.ts` | Stack Overflow (numeric user id): reputation, answers, questions, badges; Stack Exchange API. |
| `codeforces.ts`    | Codeforces: rating, max rating, contests, solved problems; official API.                      |
| `devto.ts`         | dev.to: articles, reactions, comments; official API.                                          |
| `store.ts`         | The `ProfileStore` interface and a memory store with the same rules (tests).                  |
| `schema.ts`        | The Postgres tables; `npm run db:setup` runs it.                                              |
| `neonStore.ts`     | The Neon store, in the analytics database.                                                    |
| `refresh.ts`       | `refreshProfiles`: today's snapshot per automatic profile; failures stored, never thrown.     |
| `cards.ts`         | `profileCards` (latest, weekly change, 90-day series) and the number formatting.              |
| `action.ts`        | `handleProfileAction`: the lab forms (add, edit, remove, enter, update now).                  |
