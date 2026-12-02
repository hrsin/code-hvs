# PHASE 02: Design system (tokens, primitives, behaviors)

> Standalone prompt. Paste it whole into a fresh Claude Code session at the repo root.

## Context
You are building the design system for a dark, neon, sci-fi HUD-styled portfolio. The owner's core requirement: **edit one component and every instance updates, while any single instance can still get extra features or overrides.** This phase delivers that system.

## Preflight (mandatory)
1. Read `CLAUDE.md`, `docs/PROGRESS.md` and `docs/DECISIONS.md`.
2. Read `docs/PROJECT_BRIEF.md` **§5, §6, §8.4, §14, §15 (accessibility)**.
3. `git status` and `git log --oneline -10`. Confirm the tag `phase-01-complete` exists. If not, stop and tell me.
4. If an interrupted task exists, follow `prompts/00-RESUME.md`.
5. Copy T1–T10 into the PROGRESS task board, set the phase to `02-design-system`, print the Preflight Report and plan, then wait for "go".

## Tasks (CLAUDE.md §1.2 for each)

**T1: Token JSON files**
- `src/design/tokens/{color,typography,spacing,radius,motion,z,shadow}.json` with exactly the values in Brief §5. Use a two-level structure: `primitive` (raw palette) and `semantic` (role names referencing primitives).
- ✅ The JSON validates against a zod schema in `scripts/tokens.schema.ts`.

**T2: Token build script**
- `scripts/build-tokens.ts` generates `src/design/generated/tokens.css` (`:root{--color-bg:…}` plus a `@media (prefers-reduced-motion: reduce)` block that zeroes durations) and `tokens.ts` (typed `as const` export for JS and Three.js).
- Hook it into `predev` and `prebuild`. The generated files are committed with a "DO NOT EDIT" header.
- ✅ Changing one JSON value and rebuilding changes the CSS var; there's a unit test for it.

**T3: Contrast checker**
- `scripts/check-contrast.ts` (also a Vitest test) computes WCAG ratios for every text-on-surface pair in use (text, muted, faint, primary, on-primary/primary, accent, amber on bg/surface-1/surface-2). It fails if body text < 4.5 or UI/large text < 3. Print a table.
- If a token fails, adjust the **value** (keep the hue) and note it in DECISIONS.md.
- ✅ The test passes; the ratio table is in the commit body.

**T4: Global styles & fonts**
- `reset.css` (modern reset), `global.css` (body bg/text, font stacks from tokens, `::selection` in the accent, focus-visible ring, scrollbar styling, `scrollbar-gutter: stable`), `utilities.css` (`.visually-hidden`, `.container`, `.stack`, `.cluster`).
- Fonts via @fontsource with only the needed weights and subsets. Preload the display font for the hero.
- ✅ A temporary page shows type scale samples; no FOIT.

**T5: Behavior runtime (framework-agnostic, `src/core/behaviors/`)**
- `types.ts` (`Behavior = { name: string; attach(el, opts): Cleanup }`), `registry.ts`, `init.ts` with `initBehaviors(root = document)` and `destroyBehaviors(root)`. It parses `data-behavior` (space-separated) and `data-behavior-opts` (JSON keyed by behavior name), and keeps a `WeakMap<Element, Cleanup[]>`.
- `reducedMotion.ts` helper (a live media-query subscription) in `src/core/motion/`.
- Unit tests: attach/cleanup lifecycle, unknown behavior warns (dev only), bad JSON is handled.
- ✅ Tests pass; `src/core` has zero framework imports (lint proves it).

**T6: Behaviors, batch 1**
- `magnetic`, `ripple`, `reveal`, `scramble`, `glitch`. Each respects reduced motion and pointer type, uses token durations (from `tokens.ts`) and cleans up fully. Glitch stays at ≤ 3 flashes/s.
- ✅ A unit test per behavior (attach → simulate → cleanup → no listeners left).

**T7: Behaviors, batch 2**
- `tilt`, `counter` (IntersectionObserver-triggered count-up, formats "20x", "190+", "60%"), `parallax`, `cursorLabel`, `sound` (Web Audio blip; global mute in localStorage wrapped in try/catch; **off by default**).
- ✅ Tests pass.

**T8: Primitive components, batch 1 (`src/ui/components/`)**
- `Button` (full spec in §6: variants primary/ghost/hud/danger/link, sizes, polymorphic `as`/`href`, slots, `tokens` prop mapped to `--btn-*` vars, `behaviors`/`behaviorOpts` props, loading/disabled states, and **every interaction state from the §6 table**). `button.css` uses only component tokens that fall back to semantic tokens.
- `Link`, `Text`, `Heading`, `Icon` (an inline SVG sprite: github, linkedin, mail, download, arrow-right, external, copy, check, x, menu, sound-on/off).
- A shared helper `src/ui/lib/behaviorAttrs.ts` to turn props into data attributes (used by every component).
- ✅ A JSDoc header on each component documents its props and the three customization levels.

**T9: Primitive components, batch 2**
- `Section`, `Container`, `Card`, `Tag`, `Stat`, `TimelineItem`, `HudFrame` (chamfered clip-path plus corner ticks), `FormField`/`Input`/`Textarea`/`Select`, `Toast` (+ `src/core/ui/toast.ts` queue with `aria-live`), `Tooltip`, `Modal` (focus trap, Esc, inert background).
- ✅ All keyboard-operable; focus is visible on every one.

**T10: UI playground at `/lab/ui` (temporarily public; phase 09 gates it)**
- It renders each component × variant × size × state (including forced `:hover`/`:focus` demo classes), plus behavior demos, and a **customization demo** showing all three levels side by side:
  1. a global Button,
  2. variant buttons,
  3. one instance with `tokens={{bg:'accent'}}` + `behaviors={['magnetic','glitch']}`.
- Add a page-level note: "Edit `button.css` → all change. Add props → one changes."
- Add a Playwright smoke test that loads `/lab/ui` with no console errors.
- ✅ The page works at 360px and 1440px; no console errors.

## Exit checklist
- [ ] T1–T10 DONE with hashes; `npm run verify` passes
- [ ] Contrast table passes AA
- [ ] Zero hard-coded colors, durations or z-indexes in `src/ui/**` (`grep -RnE "#[0-9a-fA-F]{3,6}\b|[0-9]+ms" src/ui` returns only token files or comments; explain any exceptions)
- [ ] All behaviors are unit-tested and reduced-motion-safe
- [ ] The customization demo shows all three levels working
- [ ] Tag `phase-02-complete`; PROGRESS shows `PHASE 02 COMPLETE` and "Next: prompts/03-content-layer.md"

## Handoff
Print the component list with props, the behavior list and screenshots or descriptions of `/lab/ui`, plus the next prompt to paste.
