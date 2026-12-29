# `src/content/`: editing the site's content

All of the site's words and facts (projects, roles, skills, profile, links, headings, descriptions) are in one file: **[`content.yaml`](content.yaml)**. You can edit it without touching code. The pages, the 3D scene and a future "ask my portfolio" AI all read from it. The notes at the top of the file explain the format; this page explains every field.

**Ground rule:** only write things that are true and that you are happy to publish. Anything you don't know yet stays as a line starting with `TODO(owner):`, so it is easy to find (search the file for `TODO(owner)`).

## Check your edit

After any change, run this from the repo root:

```powershell
npm run verify
```

It fails with the line number and the field if something is wrong (a typo in a category, a date in the wrong format), for example `line 349, projects > #1 > card > accent: must be #rrggbb in lower case`. Fix it and run it again. `npm run dev` shows the site locally and picks up every save; a mistake is reported in its terminal and the last good version stays on screen.

## Parts of the file

| Part           | What it holds                                                                                  |
| -------------- | ---------------------------------------------------------------------------------------------- |
| `profile`      | Name, title, tagline, summary, location, email, domain, resume path.                           |
| `socials`      | GitHub, LinkedIn and email links.                                                              |
| `nav`          | Top navigation links of the lab, privacy and 404 pages.                                        |
| `city`         | The words on the home, About, Projects and Contact pages, the headline numbers, the tool belt. |
| `experience`   | One entry per role.                                                                            |
| `projects`     | One entry per project: its settings, then `body`, the write-up.                                |
| `skills`       | Skill groups and which projects/roles show each skill.                                         |
| `achievements` | Awards and results.                                                                            |
| `education`    | Degrees.                                                                                       |
| `pages`        | Titles and descriptions for search engines; the privacy and 404 pages.                         |
| `flags`        | Feature switches (on/off).                                                                     |

Not in the file, because nobody edits them by hand: `site/activity.json` (the About page's activity grid; `npm run github` refreshes it) and `diagrams/` (drawn by `npm run diagrams`). Short interface labels (Back, Next, the form's field names, the city's menu) are in the components, and the resume PDF is made from `docs/source/resume.html`.

The rules for every field (the "schemas") are in `src/core/content/` (`types.ts`, `siteTypes.ts`, `cityTypes.ts`, `pageTypes.ts`). You don't need to read them; `npm run verify` enforces them.

## Common formats

- **Dates** are `"YYYY-MM"`, e.g. `"2025-03"` for March 2025. A period is `{ "start": "2025-03", "end": "2026-09" }`. Leave `end` out (or write `"present"`) for something ongoing; it shows as "Mar 2025 – Present".
- **`updated`** (on a project, and on each page under `pages.search`) is a full day, `"2026-12-29"`: when the words on that page last changed. Leave it out if you don't know; never set it to today without a change.
- **Ids, slugs and anchors** are lowercase words joined by hyphens: `six-layer-ecu`, `lead`.
- **Metrics** are `{ value, label }` pairs, e.g. `{ value: 20x, label: faster processing }`. `value` is text, so `190+`, `~60%` and `2.5x` all work. Add `headline: 1`, `2` or `3` to mark it as a headline number (kept for other uses; the city's three numbers are `city.stats`). Each position may be used only once (verify checks this).

## Add a project

1. Copy an existing entry under `projects`, from its `- title:` line to the end of its `body`, and paste it after the last one.
2. Edit its fields:

| Field               | Required         | Meaning                                                                                                                                                                                                                                                                                                    |
| ------------------- | ---------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `title`             | yes              | Display name.                                                                                                                                                                                                                                                                                              |
| `slug`              | yes              | URL name: the page is `/projects/<slug>`. Each project needs a different one.                                                                                                                                                                                                                              |
| `updated`           | no               | The day the words on its page last changed, `2026-12-29`. The sitemap shows it to search engines. Change it when you change the words, and only then.                                                                                                                                                      |
| `summary`           | yes              | One sentence for cards and search results.                                                                                                                                                                                                                                                                 |
| `searchDescription` | no               | The text under a search result, when `summary` is longer than about 165 characters.                                                                                                                                                                                                                        |
| `role`              | no               | Your role on it.                                                                                                                                                                                                                                                                                           |
| `period`            | no               | `{ start: "2025-03", end: "2026-09" }`.                                                                                                                                                                                                                                                                    |
| `category`          | yes              | One or more of: `embedded`, `hardware`, `pcb`, `perception`, `robotics`, `data`, `python`, `web`, `ai`, `agentic`. The `/projects` filter buttons use `embedded`, `data`, `web` and `ai`, so include at least one of those if you want the project to appear under a filter.                               |
| `stack`             | no               | Tools and parts shown as chips, e.g. `[STM32H753, CAN FD]`.                                                                                                                                                                                                                                                |
| `metrics`           | no               | Results, see "Common formats".                                                                                                                                                                                                                                                                             |
| `links`             | no               | `{ github: https://…, demo: https://…, site: https://… }`, all optional.                                                                                                                                                                                                                                   |
| `cover`             | no               | Image path under `public/`, e.g. `/projects/my-slug.avif`.                                                                                                                                                                                                                                                 |
| `featured`          | no               | `true` puts it on the landing page (default `false`).                                                                                                                                                                                                                                                      |
| `order`             | yes              | Sorting number; lower comes first. Each project needs a different number.                                                                                                                                                                                                                                  |
| `visibility`        | no               | Who can see it; see below. Default `public`.                                                                                                                                                                                                                                                               |
| `card`              | yes for `public` | How it appears in the city: `name` (up to 20 characters), `kind`, `tagline` (up to 100), `tags`, `visual` (`board`, `lidar`, `lap`, `pipeline`, `site` or `signal`), optional `demo` (up to 80: what the moving drawing on the home page shows) and `accent` (a `'#rrggbb'` colour no other project uses). |

3. Write the `body` (everything indented under `body: |`) with these five headings, in this order: `## Problem`, `## Approach`, `## Architecture`, `## Results`, `## What I learned`. Plain Markdown (lists, links, **bold**) works.
4. If a skill under `skills` was used, add the project's slug to that skill's `usedIn` list.
5. Run `npm run verify`.

### `visibility` and `featured`

| `visibility` | Listed on `/projects` and the landing page? | Reachable by URL?                                 | Search engines |
| ------------ | ------------------------------------------- | ------------------------------------------------- | -------------- |
| `public`     | yes                                         | `/projects/<slug>`                                | indexed        |
| `unlisted`   | no                                          | `/projects/<slug>` (share the link)               | not indexed    |
| `lab`        | no                                          | only `/lab/projects/<slug>`, behind the lab login | not indexed    |

`featured: true` only matters for `public` projects: they also appear in the landing page's "Featured projects" section, sorted by `order`. An unlisted or lab project never shows on the landing page, even if `featured` is `true`.

## Add a role

1. Copy an entry under `experience` and paste it after the last one.
2. Fields: `org`, `role`, `summary` (one or two sentences for the city's timeline, from the resume), `anchor` (the `/experience#<anchor>` link name; must not equal a project slug), `period`, optional `location`, `bullets` (full sentences, as on the resume), `highlights` (short key results; the first one shows on the landing timeline), optional `metrics`, and `skills` (exact skill names from `skills`).
3. Every name in a role's `skills` must exist under `skills`, and that skill's `usedIn` must list the role's anchor (and the other way round). Verify tells you if one side is missing.

## Add a skill

Under `skills`, add `- name: …` to the right group's `items`, with `usedIn: [project-slug, role-anchor]` on the next line. `usedIn` may be empty, and may only name **public** projects or role anchors. To add a group, copy a whole group (`id`, `label`, `items`). An optional `level` (text) is allowed per skill.

## Site data notes

- `profile`: `email` is stored only here; the email social link and contact page use it. `_verify: true` marks it as still to be confirmed; delete that line once it is. The phone number is private and stays out of this repository (ADR-072). `tagline` is the one-line hero statement.
- `socials`: `type: link` entries need `url` and `handle`; the `type: email` entry has no address (it comes from the profile). `icon` is one of the site's icon names (`github`, `linkedin`, `mail`, …).
- `flags`: every flag must be present and `true` or `false`: `aiChat`, `sceneThemeSwitcher`, `soundFx`, `labTeaser`, `webgpu`, `gyro` (phones: tilt the device to look around the 3D scene).
- `nav`: `variant: primary` draws a link as a button.
- `pages.search`: `title` is the browser tab, `description` the text under a search result, `label` the small line on link previews. `{name}` and `{orgs}` are filled in. The home page's title comes from the profile (name, first part of `title`, city). A project page uses its own `title`, and its `searchDescription` or else its `summary`. Keep a title under about 65 characters with your name, and a description under about 165; a test checks both.
