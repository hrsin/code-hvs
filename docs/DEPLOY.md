# DEPLOY: Shipping code-hvs.com on Vercel

The exact steps for the owner. Do them in order. Phase 11 (T2) wrote this guide, and T3 checks
it against a real preview deploy.

## What gets deployed
- `npm run build` runs `astro build` with the Vercel adapter. That writes `.vercel/output` (the
  Build Output API): static pages, plus one function for the on-demand routes (`/api/contact` and
  `/lab/**`).
- `scripts/security-headers.ts` then copies the `headers` from `vercel.json` into
  `.vercel/output/config.json`. It also fails the build if an inline script isn't allowed by the
  CSP (see "Security headers" below).
- On Vercel, `buildCommand` in `vercel.json` comes first (it overrides the dashboard's build command).
  `scripts/city-films.ts` downloads the film of the city (2.2 GB) from the GitHub release named in
  `scripts/city-films.json`, checks it and unpacks it into `public/city-video/` (ADR-146, ADR-148). A
  size that cannot be had is left out. If a time of day or a shape has none, the log says so
  (`[city-films]`) and everybody gets the live city. `astro.config.mjs` tells the page which sizes
  there are.
- Node version: `.nvmrc` for CI, and `engines` in `package.json` for Vercel.

## 1. Connect the repo
1. Go to [vercel.com/new](https://vercel.com/new) and import the GitHub repo `code-hvs`. Grant the
   Vercel GitHub app access to this one repo only.
2. Set **Framework preset** to Astro, **Build command** to `npm run build` (not `astro build`:
   the header step runs after it), and leave **Output directory** at its default (the adapter
   decides). Set **Install command** to `npm ci`.
3. Add the environment variables (section 2) **before** the first deploy, then deploy.

Every push to a branch now gets a preview URL, and every push to `main` gets a production
deploy. Vercel also posts deployment events to GitHub, and those trigger the Lighthouse job in CI
(`.github/workflows/ci.yml`, job `lhci`).

## 2. Environment variables
Set these in Vercel under **Project → Settings → Environment Variables**. Tick both **Production**
and **Preview** unless the table says otherwise. They are server secrets: none of them reaches the
browser. On your own computer the same names go in `.env.local`, a copy of `.env.example` that Git
ignores; `npm run private` lists which are set there. Vercel can't read that file, so each value has
to be entered in both places. `OWNER_PHONE` is your own record: don't add it to Vercel.

| Variable | Required | Purpose |
|---|---|---|
| `RESEND_API_KEY` | yes | Lets `/api/contact` send email through Resend. Without it, production answers 503 and the form shows a prefilled `mailto:` link instead. |
| `CONTACT_TO_EMAIL` | yes | The inbox that receives contact-form messages. It is never shown to visitors. |
| `CONTACT_FROM_EMAIL` | optional | The sender, e.g. `code-hvs <contact@code-hvs.com>`, once the domain is verified in Resend (section 4). If unset, Resend's test sender is used, and it **only delivers to the Resend account owner's own inbox**. |
| `LAB_USER` | yes, for the lab | Your user ID for `/lab/login`. Any case works when you type it. |
| `LAB_PASSWORD_HASH` | yes, for the lab | Your lab password, scrambled. Make it on your computer with `npm run lab-password`: it asks for the password twice, without showing it, and prints one line starting `pbkdf2-sha256$`. Paste that line here. The password itself is stored nowhere. |
| `LAB_PASSWORD` | no longer needed | The old single password. It works only until `LAB_USER` and `LAB_PASSWORD_HASH` are both set; delete it once you've signed in with them. |
| `LAB_GOOGLE_EMAIL` | optional | The one Google address allowed into the lab (section 8). |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | optional | Google sign-in keys (section 8). The button shows only when these two and `LAB_GOOGLE_EMAIL` are all set. |
| `LAB_SECRET` | yes, for the lab | 32+ random characters. They sign the lab session cookie and invite links. Changing it logs everyone out and revokes every invite. Generate it with `node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"`. Use different values for Production and Preview if you like. |
| `DATABASE_URL` | optional | The analytics database (section 9). Set by Vercel when you connect Neon. Without it the site sends visits nowhere and `/lab/analytics` says it isn't set up. |
| `CRON_SECRET` | with analytics | 16+ random characters. Vercel's daily schedule sends it to `/api/analytics/rollup`, which refuses anything else (section 9). |
| `GITHUB_TOKEN` | optional | A GitHub fine-grained token with no permissions, for the lab's GitHub profile: its own rate limit instead of the one Vercel's servers share (section 9). |
| `PUBLIC_FLAG_<NAME>` | optional | Build-time feature-flag overrides, e.g. `PUBLIC_FLAG_AI_CHAT=true` (the camel-case name `aiChat` becomes `AI_CHAT`). These **are** bundled into the browser. The defaults live in `src/content/site/content.yaml`. |

Never set `CONTACT_PROVIDER` on Vercel. It only exists so the e2e tests log messages instead of
sending them.

After you change a variable, redeploy. Go to **Deployments → ⋯ → Redeploy**: Vercel doesn't
rebuild by itself.

## 3. Domain: `code-hvs.com` with `www` → apex
> **In use since 2026-12-30 (ADR-133).** `code-hvs.com` answers over https. `www.code-hvs.com` and
> `code-hvs.vercel.app` redirect to it (308), set in **Settings → Domains**. Previews keep their own `vercel.app`
> addresses.

1. Go to **Project → Settings → Domains**. Add `code-hvs.com`, then add `www.code-hvs.com` and choose
   **Redirect to code-hvs.com** (308).
2. Point DNS at Vercel. Use **one** of these:
   - **Option A (simplest): Vercel DNS.** At your registrar, set the domain's nameservers to
     `ns1.vercel-dns.com` and `ns2.vercel-dns.com`. Vercel then creates the apex and `www` records
     and HTTPS on its own. You'll add the Resend records (section 4) in Vercel's DNS tab.
   - **Option B: keep DNS at your registrar.** Add these records:

     | Type | Name | Value |
     |---|---|---|
     | A | `@` | `76.76.21.21` |
     | CNAME | `www` | `cname.vercel-dns.com` |

     If the Domains page shows different values for your project, **use those**: Vercel's page is
     the source of truth.
3. Wait until both domains show **Valid Configuration**. Vercel issues the TLS certificate on its
   own.

The site's canonical address is `profile.domain` in `src/content/content.yaml` (`astro.config.mjs` reads it): sitemap,
canonical links and OG URLs.

## 4. Resend: send from your own domain (optional, recommended)
1. In Resend, go to **Domains → Add domain** and enter `code-hvs.com`.
2. Add the records it shows at your DNS host (Vercel DNS for option A, the registrar for option B).
   They are usually an SPF `TXT` record, a DKIM `TXT` record and an `MX` record on a `send.` subdomain.
   Copy them exactly from Resend.
3. Once the domain is verified, set `CONTACT_FROM_EMAIL` (section 2) and redeploy.

## 5. Preview protection and Lighthouse in CI
Vercel protects preview URLs with Vercel Authentication by default. That's good, but it also
blocks the CI Lighthouse job. To let CI in:
1. Go to **Project → Settings → Deployment Protection → Protection Bypass for Automation** and
   create a secret.
2. In GitHub, go to **repo → Settings → Secrets and variables → Actions → New repository secret**.
   Name it `VERCEL_AUTOMATION_BYPASS_SECRET` and paste the value.

If you skip this, the `lhci` job gets the login page instead of the site and fails.
`npm run lhci` locally still works.

Vercel's preview toolbar (comments) loads scripts from `vercel.live`. The site's CSP blocks
those, so the toolbar doesn't work on previews. That's expected: the CSP is the same on preview and
production.

## 6. Check a deploy
```sh
curl -sI https://code-hvs.com/ | grep -iE "content-security|strict-transport|x-content-type|permissions-policy|referrer"
curl -sI https://code-hvs.com/lab        # 302 to /lab/login, X-Robots-Tag: noindex
```
Then open the site and check that the console is free of CSP errors. Send yourself a message
through `/contact`, and sign in at `/lab/login`.

## 7. Roll back
- **Fastest: Vercel Instant Rollback.** Go to **Deployments**, pick the last good production
  deploy, then **⋯ → Instant Rollback**. It takes seconds and needs no rebuild. Later pushes to
  `main` deploy again as usual, so fix forward or revert.
- **From git:** `git revert <bad-commit>` and push `main`. Or redeploy a known-good tag: every
  phase is tagged (`phase-NN-complete`, `v1.0.0`). Run `git checkout -b hotfix v1.0.0`, push it,
  then promote that preview in Vercel (**⋯ → Promote to Production**).

## 8. Google sign-in for the lab
Optional: the user ID and password work without it. It takes about ten minutes in Google Cloud,
free, with no review by Google, because only you use it.

1. **A project.** Go to **console.cloud.google.com**, sign in with the Google account you'll use
   for the lab, and create a project (top bar → project list → **New project**), e.g. `code-hvs`.
2. **The consent screen.** Go to **APIs & Services → OAuth consent screen** (it may be called
   **Google Auth Platform → Branding**).
   - **User type:** External.
   - **Details:** app name `code-hvs lab`, and your email as both the support and the developer
     contact.
   - **Scopes:** add `openid` and `.../auth/userinfo.email` only.
   - **Test users (or Audience):** add your own address.
   - **Publishing status:** leave the app in **Testing**. Then only test users can sign in, and
     Google doesn't review it.
3. **The keys.** Go to **APIs & Services → Credentials → Create credentials → OAuth client ID**.
   - **Application type:** Web application. **Name:** `code-hvs lab`.
   - **Authorised redirect URIs:** add all of these:
     - `https://code-hvs.com/lab/google/callback`
     - `http://localhost:4321/lab/google/callback`, for `npm run dev`
   - **Create:** Google shows a **Client ID** and a **Client secret**. Copy both.
4. **Vercel.** Add `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` and `LAB_GOOGLE_EMAIL` (your
   address) as in section 2, for Production and Preview. Then redeploy. Add the same three lines
   to `.env.local` to use it on your computer.
5. **Check.** `/lab/login` now shows **Sign in with Google**. Pick your account, and you land in
   the lab. Any other account gets "Access denied."

A preview deployment has its own address, which isn't in the list in step 3, so Google refuses
sign-in there. Use the user ID and password on previews.

## 9. Analytics, profiles and hours database (Neon)
Optional: the site works without it; nothing is counted, the lab's Profiles and Hours pages say they aren't set up, and the About chart shows GitHub only. Neon's free plan is enough.

1. **Create it.** In the Vercel dashboard open the project → **Storage** → **Create database** →
   **Neon** → the **Free** plan. Name it, e.g. `code-hvs-analytics`, and pick the region nearest
   the site's functions.
2. **Connect it** to **Production** and **Preview**. Vercel adds `DATABASE_URL` (and a few other
   Neon names the site doesn't use) to the project.
3. **The schedule's secret.** On your computer run
   `node -e "console.log(crypto.randomBytes(32).toString('hex'))"` and add the result as
   `CRON_SECRET` (section 2), for Production and Preview.
4. **Your computer.** Copy `DATABASE_URL` (Vercel → Storage → the database → **.env.local** tab)
   and the same `CRON_SECRET` into `.env.local`. `npm run private` should now show both as set.
   `npm run dev` then reads the live figures in the lab but never writes your local visits
   (ADR-121). To test the collector against the database, add `ANALYTICS_IN_DEV=1` to
   `.env.local`, restart the dev server, and remove it again when you're done.
5. **The tables.** Run `npm run db:setup` once. It prints `analytics, profile, hours and settings tables
   ready` and is safe to run again. If it fails with `ENOTFOUND` (your computer's DNS can't find
   Neon's address), run `npm run db:sql` instead, copy what it prints, and run it in Neon's
   **SQL Editor** (Vercel → Storage → the database → **Open in Neon**). It is also safe to run again.
6. **Redeploy** (Deployments → ⋯ → Redeploy), so the site and the daily 03:00 UTC summary job
   (in `vercel.json`) pick up the new names.
7. **Check.** Open `/lab/analytics`: it shows zeros, or your first visits, instead of "Analytics
   isn't set up yet." Your own browser is left out once you've opened the lab; the switch at the
   bottom of that page counts it again.
8. **Profiles.** Open `/lab/profiles`. The first visit adds GitHub (`hrsin`), LeetCode (`hrsin`)
   and LinkedIn (by hand). GitHub and LeetCode fill in at the next 03:00 UTC job, or press
   **Update now** on their cards. LinkedIn has no API: open **Enter numbers** on its card. LeetCode
   has no official API either, so if its card says "Couldn't update", enter its numbers by hand.
   If the GitHub card often says `api.github.com answered 403`, the limit GitHub shares among
   Vercel's servers ran out: create a fine-grained token on GitHub (Settings → Developer settings,
   public repositories, no permissions) and add it as `GITHUB_TOKEN` (section 2), then redeploy.
   Already set up the database before profiles existed? Run `npm run db:setup` again.
9. **Hours.** Open `/lab/hours`. The first visit adds the kinds Coding, Gaming, YouTube, Socials
   and Relaxing. Pick a day, fill in the boxes (quarter hours; leave a box empty if you didn't
   record it) and press **Save day**. The About page chart shows saved days within ten minutes.
   Already set up the database before hours existed? Run step 5 again (`db:setup`, or `db:sql` in
   the SQL Editor).
10. **Lab redesign additions.** No new tables or settings. Daily figures, time per page, retention and the
   response and layout-shift speed scores count from the deploy date; earlier ranges show weeks and say so.
   New profile sites: in `/lab/profiles`, add Stack Overflow with your numeric user id (the number in
   your profile address, `stackoverflow.com/users/<id>/…`), Codeforces with your handle, and dev.to
   with your username.

**The site's default view (ADR-096).** `/lab/ui` can set whether the site opens by day, at dusk or by night. It
needs the `site_settings` table: after deploying this, run `npm run db:setup` once more (or
`npm run db:sql` in Neon's SQL Editor). Until then the site opens at dusk and saving in the lab says
it could not. A change reaches visitors within a few minutes; anyone who has used the time of day
switch keeps their own choice.


## 10. New films of the city
Every visitor sees a recording first (ADR-146), so a change to the city, or to the words in it,
reaches them only with new films. You need Windows with Edge and a good graphics card, and about
5 GB free. Recording everything takes about 30 minutes on an RTX 5060; use nothing else meanwhile.

1. In `src/core/city/film/clips.ts` give `TAKE` the next number (`take-4`): browsers keep the old
   files for good.
2. `npm run dev` in one terminal. In another: `npm run film:clips`. It writes 405 clips into
   `public/city-video/<take>/`. For some of them only: `npm run film:clips -- dusk wide stand-0,way-0`.
   After each loop of Projects and Contact it prints where the page's plates belong in the picture. If
   those numbers changed, put them into `SPOTS` in `film/timing.ts`.
3. Look at them: build with `PUBLIC_CITY_FILM=1`, then `npm run preview`.
4. `npm run film:pack -- <folder outside the project> city-film-4` packs them into 27 archives there
   and writes the release's name and the sums into `scripts/city-films.json`.
5. Publish the 27 archives in a **new** GitHub release of that name, **before** the change is pushed:
   the build downloads them. Keep the old release: older builds, and a rollback that builds again,
   download from it.

If a path in `public/halcyon/paths/` takes longer or shorter than before, look at `SHOTS` in `clips.ts`
first. `PACE` (`camera/holds.ts`) concerns only the live city. A change to the number of roles
(`ROLES`) needs new films.

**To switch the film off:** take `buildCommand` out of `vercel.json`. Everybody then gets the live city.

### Traffic
Vercel's Hobby plan includes 100 GB a month, for the whole site. What the clips weigh, by the archives of
`city-film-4` (one time of day; the page fetches ahead only what comes next, so few visits load them all):

| Size | One loop, about | All 15 clips | Visits that see everything in 100 GB |
|---|---|---|---|
| 720p H.264 | 5 MB | 49 MB | 2,000 |
| 1080p HEVC | 6 MB | 62 MB (67 tall) | 1,600 |
| 1080p H.264 | 9 MB | 90 MB | 1,100 |
| 1440p HEVC | 13 MB | 117 MB (129 tall) | 800 |
| 4K HEVC | 23 MB | 226 MB | 440 |

Each visit also begins with a clip in the lightest size, and computers that stay fetch about 17 MB for
flying (ADR-147).

## Security headers
`vercel.json` is the single source. Every route gets:

| Header | Value / why |
|---|---|
| `Content-Security-Policy` | See the breakdown below. |
| `Strict-Transport-Security` | `max-age=63072000; includeSubDomains`, i.e. 2 years. `preload` is left out on purpose: joining the browser preload list is hard to undo. Add it later if you want. |
| `X-Content-Type-Options` | `nosniff` |
| `X-Frame-Options` | `SAMEORIGIN`. The lab frames its own static builds. |
| `Cross-Origin-Opener-Policy` | `same-origin` |
| `Permissions-Policy` | `gyroscope` and `accelerometer` are allowed for the site itself only (the `gyro` flag's device tilt). Magnetometer, camera, microphone, geolocation, payment, USB and topics are off. |
| `Referrer-Policy` | `strict-origin-when-cross-origin` everywhere except `/lab/**`, where the middleware sends `no-referrer`. |

Caching: `/_astro/*` (hashed JS, CSS and fonts) is `immutable` for a year (set by the adapter).
`/models/*`, `/textures/*`, `/fonts/*` and `/stills/*` aren't hashed, so they get 1 day plus a week of
`stale-while-revalidate`. A replaced model shows up within a day without a cache purge.

### CSP allowances, one by one
| Directive | Allows | Why |
|---|---|---|
| `default-src 'self'` | own origin | Everything is self-hosted: fonts, models, scripts. No third-party origins at all. |
| `script-src 'sha256-…'` ×3 | two inline scripts in `BaseLayout.astro`, one in `CityLayout.astro` (drops `no-js`, applies the remembered day theme) | The `no-js → js` class swap and the loader's 6 s fallback timer must run before first paint. `scripts/security-headers.ts` fails the build if their hashes change. Copy the new hash it prints into `vercel.json`. |
| `script-src 'wasm-unsafe-eval'` | compiling WebAssembly | The Meshopt, Draco and KTX2 (Basis) decoders for 3D assets are WASM. This does **not** allow JS `eval`, and there's no `unsafe-eval`. |
| `worker-src blob:` | workers from blob URLs | The KTX2 and Draco loaders start their decoder workers from generated blob URLs. |
| `img-src data: blob:`, `connect-src data: blob:`, `media-src data: blob:` | in-memory resources | glTF embedded images and buffers, decoded textures, and sound effects. |
| `style-src 'unsafe-inline'` | inline styles | Astro inlines small CSS. Components set per-element custom properties (`style="--i: 2"`), and the view-transition router adds styles. Hashes can't cover `style=""` attributes. The risk is low next to inline script. |
| `frame-src 'self'`, `frame-ancestors 'self'` | the lab's own iframes | `/lab/embed` frames gated static builds (sandboxed). Nobody else can frame the site. |
| `object-src 'none'`, `base-uri 'self'`, `form-action 'self'` | — | The usual hardening. The forms post only to `/api/contact` and `/lab/login`. |

Resend is called from the server function only (`/api/contact`), so the browser CSP needs no
Resend origin.
