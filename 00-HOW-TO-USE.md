# How to use the build prompt

`prompts/build-from-scratch.md` is one file that holds the whole site: what to build, every decision, the order of work, and the data (your content, colours, camera paths, database tables). A model can build the site from it alone, without asking you anything.

## Build the site again

1. Copy `prompts/build-from-scratch.md`, and nothing else, into an empty folder.
2. If you changed `src/content/content.yaml` since the file was made, replace the copy under `#### FILE: src/content/content.yaml` with the new one.
3. Open Claude Code in that folder, in auto mode, and send:

   > Build the site described in build-from-scratch.md, all of it, without stopping to ask me anything.

4. If a session ends early (a usage limit, for example), open the folder again and send:

   > Continue the build in docs/BUILD.md from docs/PROGRESS.md.

It commits its work locally but never pushes, deploys or creates accounts. Its last message says what you do next: connect Vercel and add your keys.

A computer with a graphics card gives better pictures and real timings. Without one the build still works, slowly.

## Work on this site

This repository is the live site, not a build from the prompt. For changes here, read [`docs/HANDBOOK.md`](docs/HANDBOOK.md) and [`CLAUDE.md`](CLAUDE.md).

The old phase prompts are in git history: `git log -- prompts/`.
