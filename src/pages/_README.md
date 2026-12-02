# `src/pages/`

Routes only (the `_` prefix keeps this file from becoming a route). Pages compose `src/ui` components and pass content in, with no business logic. Server routes (`api/`, `lab/`) opt into SSR with `export const prerender = false`.
