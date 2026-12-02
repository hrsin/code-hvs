# `src/design/`

Design system source. `tokens/` (JSON) is the single source of truth for color, type, spacing, radius, shadow, motion and z-index; `generated/` holds the committed build output; `styles/` holds the global CSS. Components consume tokens only via `var(--token)`.
