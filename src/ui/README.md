# `src/ui/`

`city/` is the public site's interface in React (over `src/core/city`); the rest are thin Astro adapters for the documents, the lab and the 404 page. They may import `@core/*`, `@design/*` and content types; `src/core` must never import from here. Styling uses token custom properties only.
