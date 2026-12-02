# How to use this prompt kit

This kit splits the portfolio build into **11 standalone phase prompts**. A file-based memory system lets any session (new, resumed or interrupted) continue exactly where the last one stopped.

## What's in the kit

```
portfolio-prompt-kit/
├── 00-HOW-TO-USE.md          ← you are here (for you, not for Claude)
├── CLAUDE.md                 ← copy to repo root. Claude Code auto-loads it every session
├── docs/
│   ├── PROJECT_BRIEF.md      ← the full spec (single source of truth)
│   ├── PROGRESS.md           ← live state file (Claude updates it after EVERY task)
│   └── DECISIONS.md          ← architecture decision log (Claude appends)
└── prompts/
    ├── 00-RESUME.md          ← paste this whenever a session was interrupted
    ├── 01-bootstrap.md
    ├── 02-design-system.md
    ├── 03-content-layer.md
    ├── 04-shell-loader-transitions.md
    ├── 05-3d-engine.md
    ├── 06-3d-scene-content.md
    ├── 07-landing-page.md
    ├── 08-detail-pages-contact.md
    ├── 09-lab-flags-ai-future.md
    ├── 10-quality-a11y-perf-seo.md
    └── 11-deploy-and-porting-docs.md
```

## One-time setup (5 minutes)

1. Create an empty folder, e.g. `code-hvs-portfolio/`, and `git init` it.
2. Copy into it: `CLAUDE.md` (root), the whole `docs/` folder and the whole `prompts/` folder.
3. Put your resume PDF at `docs/source/resume.pdf` and your 3 reference images at `docs/source/refs/` (`ref-cyberpunk-city.png`, `ref-workstation-1.png`, `ref-workstation-2.png`).
4. `git add -A && git commit -m "chore: add prompt kit"`
5. Open Claude Code in that folder.

## Running a phase

1. Start a **fresh** session for each phase (`/clear`, or a new `claude` process). This keeps context small, saves usage and makes instructions more likely to be followed.
2. Open `prompts/NN-*.md`, copy **the whole file** and paste it as your message.
3. Claude will first run the **Preflight** (read CLAUDE.md, PROGRESS.md and the brief, check git state, propose a plan). Approve the plan.
4. Claude works task by task. After **every** task it commits to git and updates `docs/PROGRESS.md`.
5. When the phase is done, Claude prints a **Phase Exit Report**. Review the site (`npm run dev`), then move to the next phase.

## When you hit the 5-hour or weekly limit

Nothing breaks. The worst case is losing the one task that was in progress, because:

- every finished task is already committed to git,
- `docs/PROGRESS.md` records the current phase, the task in progress and the next step,
- the task in progress is marked `IN PROGRESS` before work starts, so an interruption can be detected.

**To get back in after the limit resets**, use either option:

- **Option A (same terminal, simplest):** run `claude --continue` (or `claude --resume` and pick the session), then paste the contents of `prompts/00-RESUME.md`.
- **Option B (most robust, recommended if the old context was long):** start a fresh session and paste `prompts/00-RESUME.md`. It rebuilds everything it needs from the files and git.

Never paste the *next* phase prompt until the current phase's Exit Report says `PHASE COMPLETE`.

## Tips to stretch your usage limits

- Use **plan mode** (Shift+Tab) for the preflight of each phase. Planning is cheap; rework is expensive.
- Phases 01–04 and 07–08 are routine and run fine on a cheaper model (`/model sonnet`). Use Opus for 05, 06 (3D) and 10 (audit).
- If a phase drags on, ask Claude to "checkpoint now" (commit and update PROGRESS), then `/clear` and paste `00-RESUME.md`. A fresh context costs less per message than a long one.
- Don't ask for big unrelated changes mid-phase. Add them to the "Backlog" in PROGRESS.md instead.

## Changing your mind later

- Change content (projects, jobs, skills) by editing `src/content/**`. No code changes needed.
- Change colors, fonts or motion by editing `src/design/tokens/*.json`.
- Change the theme of the 3D scene by editing `src/core/scene/themes/*.ts` (built to be swapped).
- Moving to another framework later? `docs/PORTING.md` (written in phase 11) explains how.

## Things to fill in or verify

- [ ] **Email:** your message says `code-hvs@gmail.com` and your resume says `code.hvs@gmail.com`. Set the correct one in `src/content/site/profile.json` → `email`.
- [ ] LinkedIn handle `harshvsingh2027` (taken from the resume).
- [ ] Phone number: the kit hides it from the public site by default (`showPhone: false`) to reduce spam.
- [ ] Before phase 08: a Resend account and API key for the contact form (or pick a different provider then).
- [ ] Before phase 09: a lab password, set as a Vercel environment variable (never committed).
