# Lab login: user ID, password hash, Google (fix list 5a)

Approved by the owner on 2026-12-18.

## Intent
The lab is the owner's private area. One shared password says nothing about who came in; the owner wants a proper login: a user ID and a password stored only as a hash, plus Google sign-in limited to the owner's address. **The owner is the only person who signs in.** Invite links (ADR-036) already cover showing one page to someone else.

## Goals
- `/lab/login` asks for a user ID and password, and offers "Sign in with Google".
- The password is never stored as typed: only a salted, slow hash (PBKDF2-SHA-256 through Web Crypto).
- Google lets in exactly one address, and only if Google marks it verified.
- One error message for every failure, as now; the 5-tries-per-15-minutes limit covers both ways in.

## Non-goals
- More than one account, sign-up, password reset by email, a database (5b brings one; not needed here).
- Changing sessions, invites, scopes, sign-out or the gate (ADR-034/035/036).

## Anti-goals
- Locking the owner out during the change: `LAB_PASSWORD` keeps working until `LAB_USER` and `LAB_PASSWORD_HASH` are set.
- A new dependency. Google's OAuth is plain `fetch`; hashing is Web Crypto.
- Any secret or the hash in the repository.

## Approaches
1. **Settings only (picked):** `LAB_USER`, `LAB_PASSWORD_HASH`, `LAB_GOOGLE_EMAIL`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` in Vercel and `.env.local`. Fits one user; works today.
2. **Accounts in a database:** needed only for several users; waits for 5b. Rejected: one user.
3. **An auth library (Auth.js, Lucia):** adds dependencies and its own sessions beside the existing ones. Rejected.

## Design
- **Hash format:** `pbkdf2-sha256$<iterations>$<salt b64url>$<hash b64url>`, 600 000 iterations, 16-byte salt, 32-byte hash. Compared in constant time. `npm run lab-password` asks for the password (hidden) and prints the line to paste.
- **Password login:** user ID compared in constant time and case-insensitively; a wrong ID still runs the hash, so timing tells nothing. Without the new settings, the old `LAB_PASSWORD` check applies (user ID ignored).
- **Google:** `GET /lab/google` sets a short-lived signed state cookie (state, nonce, `next`) and redirects to Google with `openid email` and PKCE. `GET /lab/google/callback` checks the state, swaps the code at Google's token endpoint over TLS, reads the ID token's claims (issuer, audience, expiry, nonce, `email_verified`, email equal to `LAB_GOOGLE_EMAIL`), then gives the same 7-day session as a password login. Any failure lands on `/lab/login?google=failed` with the one message. The button shows only when the three Google settings are set. Both routes count against the login limit.
- **Settings:** the new names join `core/private/settings.ts` (ADR-072), `.env.example`, `docs/DEPLOY.md` and `npm run private`.

## Left to the builder
File layout inside `src/core/lab/`, test shapes, the button's look within the existing HUD components, and the owner's Google Cloud steps (written for the owner after the build).
