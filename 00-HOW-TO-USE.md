# How to use the build prompt

`prompts/build-from-scratch.md` holds the whole site: what to build, every decision and the order of work. It holds nothing about a person. It asks for that first.

## Build a site from it

1. Copy `prompts/build-from-scratch.md` into an empty folder.
2. Put your data in a folder `owner/` beside it. To build **this** site again, that is `src/content/content.yaml` and `public/resume.pdf`. For someone else, a résumé and a list of projects answer most of it; the full checklist is in the prompt, section 0.2.
3. Open Claude Code there, in auto mode, and send:

   > Build the site described in build-from-scratch.md, all of it. My data is in owner/.

   If something needed is missing, it asks for it once, before it builds anything. Don't send passwords or keys: they are never needed for the build.
4. If a session ends early (a usage limit, for example), open the folder again and send:

   > Continue the build in docs/BUILD.md from docs/PROGRESS.md.

It commits its work locally but never pushes, deploys or creates accounts. Its last message says what you do next: connect Vercel and add your keys.

A computer with a graphics card gives better pictures and real timings. Without one the build still works, slowly.

## Work on this site

This repository is the live site, not a build from the prompt. For changes here, read [`docs/HANDBOOK.md`](docs/HANDBOOK.md) and [`CLAUDE.md`](CLAUDE.md).

The old phase prompts are in git history: `git log -- prompts/`.
