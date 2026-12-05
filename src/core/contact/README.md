# `src/core/contact/`

The contact form's framework-free core (Brief §11, ADR-030): any server runtime can call it.

| File           | What                                                                                                  |
| -------------- | ----------------------------------------------------------------------------------------------------- |
| `schema.ts`    | zod schema + `parseContact` (field errors vs. bot signals) + `validateField` for inline errors.       |
| `provider.ts`  | `ContactProvider` interface, `formatEmail`, `chooseProvider` (Resend / console in dev / unavailable). |
| `resend.ts`    | Resend REST via `fetch`; maps failures to `unavailable` / `rejected` / `network`.                     |
| `console.ts`   | Dev provider that logs the formatted email.                                                           |
| `rateLimit.ts` | In-memory sliding-window limiter per key (client IP).                                                 |
