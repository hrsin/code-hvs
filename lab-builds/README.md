# `lab-builds/`

Static output of private lab sub-projects (Brief §12, ADR-037): one folder per build, e.g. `lab-builds/hello/index.html`. Served only through the gated route `/lab/builds/<name>/` and shipped inside the Vercel function. **Never put lab builds in `public/`**: the CDN serves it before the lab gate runs.

- Folder names: lowercase letters, digits and `-`. File names: no leading dot.
- Build with relative asset URLs (e.g. Vite `base: './'`); pages are served from `/lab/builds/<name>/`.
- Embed with `LabFrame` (`src/ui/lab/LabFrame.astro`); see `src/lab/README.md`.
- `hello/` is the sample the e2e uses. Keep it, or swap it for a real build and update the test.
