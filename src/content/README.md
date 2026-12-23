# `src/content/`: editing the site's content

Everything personal on the site (projects, roles, skills, profile, links) lives here as plain **Markdown** and **JSON**. You can edit it without touching code. The pages, the 3D scene and a future "ask my portfolio" AI all read from these files.

**Ground rule:** only write things that are true and that you are happy to publish. Anything you don't know yet stays as a line starting with `TODO(owner):`, so it is easy to find (search the folder for `TODO(owner)`).

## Check your edit

After any change, run this from the repo root:

```powershell
npm run verify
```

It fails with a message naming the file and the field if something is wrong (a typo in a category, a link to a project that doesn't exist, a date in the wrong format). Fix it and run it again. `npm run dev` shows the site locally.

## Folder map

| Path                     | What it holds                                                             |
| ------------------------ | ------------------------------------------------------------------------- |
| `projects/*.md`          | One file per project: settings at the top (front matter), write-up below. |
| `experience/*.json`      | One file per role.                                                        |
| `skills/skills.json`     | Skill groups and which projects/roles show each skill.                    |
| `site/profile.json`      | Name, title, tagline, summary, location, email, domain, resume path.      |
| `site/socials.json`      | GitHub, LinkedIn and email links.                                         |
| `site/achievements.json` | Awards and results.                                                       |
| `site/education.json`    | Degrees.                                                                  |
| `site/nav.json`          | Top navigation links.                                                     |
| `site/flags.json`        | Feature switches (on/off).                                                |
| `site/city.json`         | The city's headings and other copy, the headline numbers, the tool belt.  |
| `site/activity.json`     | The About page's activity grid (`npm run github` refreshes it).           |

The rules for every field (the "schemas") are in `src/core/content/types.ts` and `siteTypes.ts`. You don't need to read them; `npm run verify` enforces them.

## Common formats

- **Dates** are `"YYYY-MM"`, e.g. `"2025-03"` for March 2025. A period is `{ "start": "2025-03", "end": "2026-09" }`. Leave `end` out (or write `"present"`) for something ongoing; it shows as "Mar 2025 – Present".
- **Ids, slugs and anchors** are lowercase words joined by hyphens: `six-layer-ecu`, `lead`.
- **Metrics** are `{ value, label }` pairs, e.g. `{ value: 20x, label: faster processing }`. `value` is text, so `190+`, `~60%` and `2.5x` all work. Add `headline: 1`, `2` or `3` to mark it as a headline number (kept for other uses; the city's three numbers are `stats` in `site/city.json`). Each position may be used only once across all files (verify checks this).

## Add a project

1. Copy an existing file in `projects/`, e.g. `six-layer-ecu.md`, to `projects/<your-slug>.md`. The file name must equal the `slug`.
2. Edit the front matter (the block between the `---` lines):

| Field        | Required         | Meaning                                                                                                                                                                                                                                                                                                    |
| ------------ | ---------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `title`      | yes              | Display name.                                                                                                                                                                                                                                                                                              |
| `slug`       | yes              | URL name: the page is `/projects/<slug>`. Must match the file name.                                                                                                                                                                                                                                        |
| `summary`    | yes              | One sentence for cards and search results.                                                                                                                                                                                                                                                                 |
| `role`       | no               | Your role on it.                                                                                                                                                                                                                                                                                           |
| `period`     | no               | `{ start: "2025-03", end: "2026-09" }`.                                                                                                                                                                                                                                                                    |
| `category`   | yes              | One or more of: `embedded`, `hardware`, `pcb`, `perception`, `robotics`, `data`, `python`, `web`, `ai`, `agentic`. The `/projects` filter buttons use `embedded`, `data`, `web` and `ai`, so include at least one of those if you want the project to appear under a filter.                               |
| `stack`      | no               | Tools and parts shown as chips, e.g. `[STM32H753, CAN FD]`.                                                                                                                                                                                                                                                |
| `metrics`    | no               | Results, see "Common formats".                                                                                                                                                                                                                                                                             |
| `links`      | no               | `{ github: https://…, demo: https://…, site: https://… }`, all optional.                                                                                                                                                                                                                                   |
| `cover`      | no               | Image path under `public/`, e.g. `/projects/my-slug.avif`.                                                                                                                                                                                                                                                 |
| `featured`   | no               | `true` puts it on the landing page (default `false`).                                                                                                                                                                                                                                                      |
| `order`      | yes              | Sorting number; lower comes first. Each project needs a different number.                                                                                                                                                                                                                                  |
| `visibility` | no               | Who can see it; see below. Default `public`.                                                                                                                                                                                                                                                               |
| `card`       | yes for `public` | How it appears in the city: `name` (up to 20 characters), `kind`, `tagline` (up to 100), `tags`, `visual` (`board`, `lidar`, `lap`, `pipeline`, `site` or `signal`), optional `demo` (up to 80: what the moving drawing on the home page shows) and `accent` (a `'#rrggbb'` colour no other project uses). |

3. Write the body with these five headings, in this order: `## Problem`, `## Approach`, `## Architecture`, `## Results`, `## What I learned`. Plain Markdown (lists, links, **bold**) works.
4. If a skill in `skills/skills.json` was used, add the project's slug to that skill's `usedIn` list.
5. Run `npm run verify`.

### `visibility` and `featured`

| `visibility` | Listed on `/projects` and the landing page? | Reachable by URL?                                 | Search engines |
| ------------ | ------------------------------------------- | ------------------------------------------------- | -------------- |
| `public`     | yes                                         | `/projects/<slug>`                                | indexed        |
| `unlisted`   | no                                          | `/projects/<slug>` (share the link)               | not indexed    |
| `lab`        | no                                          | only `/lab/projects/<slug>`, behind the lab login | not indexed    |

`featured: true` only matters for `public` projects: they also appear in the landing page's "Featured projects" section, sorted by `order`. An unlisted or lab project never shows on the landing page, even if `featured` is `true`.

## Add a role

1. Copy `experience/lead.json` to `experience/<anchor>.json`.
2. Fields: `org`, `role`, `summary` (one or two sentences for the city's timeline, from the resume), `anchor` (the `/experience#<anchor>` link name; must not equal a project slug), `period`, optional `location`, `bullets` (full sentences, as on the resume), `highlights` (short key results; the first one shows on the landing timeline), optional `metrics`, and `skills` (exact skill names from `skills.json`).
3. Every name in a role's `skills` must exist in `skills.json`, and that skill's `usedIn` must list the role's anchor (and the other way round). Verify tells you if one side is missing.

## Add a skill

In `skills/skills.json`, add `{ "name": "…", "usedIn": ["project-slug", "role-anchor"] }` to the right group's `items`. `usedIn` may be empty, and may only name **public** projects or role anchors. To add a group, add `{ "id": "kebab-id", "label": "Shown name", "items": [ … ] }`. An optional `level` (text) is allowed per skill.

## Site data notes

- `profile.json`: `email` is stored only here; the email social link and contact page use it. `_verify: true` marks it as still to be confirmed; delete that line once it is. The phone number is private and stays out of this repository (ADR-072). `tagline` is the one-line hero statement.
- `socials.json`: `"type": "link"` entries need `url` and `handle`; the `"type": "email"` entry has no address (it comes from the profile). `icon` is one of the site's icon names (`github`, `linkedin`, `mail`, …).
- `flags.json`: every flag must be present and `true` or `false`: `aiChat`, `sceneThemeSwitcher`, `soundFx`, `labTeaser`, `webgpu`, `gyro` (phones: tilt the device to look around the 3D scene).
- `nav.json`: `variant: "primary"` draws a link as a button.
