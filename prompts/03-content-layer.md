# PHASE 03: Content layer (resume → portable structured data)

> Standalone prompt. Paste it whole into a fresh Claude Code session at the repo root.

## Context
All personal content must live as **portable data** (Markdown + JSON with zod schemas) so that pages, the 3D scene and a future RAG index all read from one source. **Never invent facts.** Use only `docs/source/resume.pdf` and Brief §2. Mark gaps with `TODO(owner)`.

## Preflight (mandatory)
1. Read `CLAUDE.md`, `docs/PROGRESS.md` and `docs/DECISIONS.md`.
2. Read `docs/PROJECT_BRIEF.md` **§2, §3, §10, §12 (visibility), §13 (ai category), §14 (content folder schema)**.
3. Read `docs/source/resume.pdf` and cross-check it against §2. Report any differences.
4. `git status`, `git log --oneline -10`; confirm the tag `phase-02-complete`. Handle interruptions via `prompts/00-RESUME.md`.
5. Copy T1–T7 into the PROGRESS task board, set the phase, print the Preflight Report and plan, then wait for "go".
6. **Ask me one question in the preflight:** "Should I list additional public repos from github.com/hrsin as projects? If yes, which ones?" Proceed with the resume projects only until I answer.

## Tasks (CLAUDE.md §1.2 for each)

**T1: Schemas**
- `src/content/config.ts` (the only Astro-specific file in `content/`): collections `projects` (Markdown), `experience` (JSON) and `skills` (JSON), plus `site` data files. Use the zod schemas from Brief §14.
- Also mirror the schemas as **framework-free** types in `src/core/content/types.ts` (zod schemas exported from core and re-used by config.ts, so a port keeps them).
- ✅ `astro check` passes; the schema is unit-tested with one valid and one invalid sample.

**T2: Site data**
- `profile.json` (name, title, summary, location, `email` with a `"_verify": true` flag, phone, `showPhone: false`, domain), `socials.json` (GitHub hrsin, LinkedIn harshvsingh2027, email), `achievements.json`, `education.json`, `nav.json` (from §3) and `flags.json` (all §12 flags, default false except `labTeaser`).
- ✅ Values match the resume exactly.

**T3: Experience**
- Three JSON files, one per role, with anchors `lead`, `daq`, `bms`, every bullet verbatim (light copy-editing only) and `highlights[]` (the one-line key result used on the landing page, e.g., "20x faster ECU processing"). Add `skills[]` for cross-linking.
- ✅ The bullet count matches the resume (4 / 4 / 3).

**T4: Projects**
- Five Markdown files (slugs per §2) with complete front matter: `category`, `stack`, `metrics`, `featured` (all 5 true for now), `order`, `visibility: public` and `sceneProp` (the id of the matching 3D prop from §4).
- Body sections: Problem · Approach · Architecture · Results · What I learned. Fill them **only** with resume facts. Elsewhere write `TODO(owner): …` with prompting questions (e.g., "What RTOS? What was the CAN FD bitrate?").
- Add one `visibility: lab` sample project (`lab-sample.md`) to exercise phase 09.
- ✅ Every project validates; TODOs are listed in PROGRESS → "Questions for owner".

**T5: Skills**
- `skills.json` with the 5 groups from §2. Each item has `usedIn[]` linking project slugs and experience anchors (derived from the resume, not guessed).
- ✅ Every `usedIn` reference resolves (a unit test checks referential integrity).

**T6: Selectors (pure functions in `src/core/content/selectors.ts`)**
- `getFeaturedProjects`, `getProjectsByCategory`, `getPublicProjects` (excludes unlisted and lab), `getTimeline` (sorted), `getSkillsForProject`, `getProjectsForSkill`, `getHeadlineStats` (the 3 hero stats from §9) and `formatPeriod`. They take plain arrays (not Astro collection entries) so they're portable. A thin `src/ui/lib/content.ts` adapter loads the collections and passes plain data in.
- ✅ Unit tests for every selector, including visibility filtering.

**T7: Content docs**
- `src/content/README.md`: how to add a project, role or skill, every field explained, and how `visibility` and `featured` work. Write it for the owner, who will edit content without code.
- ✅ Following the README, adding a dummy project shows up in `getPublicProjects` (test, then revert the dummy).

## Exit checklist
- [ ] T1–T7 DONE; verify passes
- [ ] Every content fact is traceable to the resume (spot-check 10 items and list them in the exit report)
- [ ] Referential-integrity test passes
- [ ] The "Questions for owner" list is updated (email, project TODOs, GitHub repos)
- [ ] Tag `phase-03-complete`; "Next: prompts/04-shell-loader-transitions.md"
