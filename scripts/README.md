# `scripts/`

Node build-time scripts (token generation, contrast checks, asset optimisation) run via npm scripts. They may import `src/design/tokens` and `src/core` pure helpers, but are never imported by the site itself.
