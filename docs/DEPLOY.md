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
| `LAB_PASSWORD` | yes, for the lab | The password for `/lab/login`. If it isn't set, the lab stays closed. |
| `LAB_SECRET` | yes, for the lab | 32+ random characters. They sign the lab session cookie and invite links. Changing it logs everyone out and revokes every invite. Generate it with `node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"`. Use different values for Production and Preview if you like. |
| `PUBLIC_FLAG_<NAME>` | optional | Build-time feature-flag overrides, e.g. `PUBLIC_FLAG_AI_CHAT=true` (the camel-case name `aiChat` becomes `AI_CHAT`). These **are** bundled into the browser. The defaults live in `src/content/site/flags.json`. |

Never set `CONTACT_PROVIDER` on Vercel. It only exists so the e2e tests log messages instead of
sending them.

After you change a variable, redeploy. Go to **Deployments → ⋯ → Redeploy**: Vercel doesn't
rebuild by itself.

## 3. Domain: `code-hvs.com` with `www` → apex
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

The site already treats `https://code-hvs.com` as canonical (`astro.config.mjs` `site`): sitemap,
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
