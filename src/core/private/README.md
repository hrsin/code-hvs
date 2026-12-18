# `src/core/private/`

The names of every secret and private value, and the one function that reads them (ADR-072). Framework-free: it never touches the environment itself. Pages and routes call `privateSettings()` from `src/ui/lib/private.ts`; ESLint refuses `astro:env/server` anywhere else.

To add one: add its name to `PRIVATE_SETTINGS` and to `readPrivate`, then to `.env.example` and `docs/DEPLOY.md`.
