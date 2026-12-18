# `src/core/lab/`

Lab gate crypto (Brief §12, ADR-034), framework-free, Web Crypto only. Secrets are passed in by the adapter (middleware, routes, the invite CLI); nothing here reads env.

| Export                                                                              | What                                                                                                                      |
| ----------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `signSession` / `verifySession`                                                     | `lab_session` cookie value: `{ iat, exp, scope }`, at most 7 days                                                         |
| `signInvite` / `verifyInvite`                                                       | `/lab/invite?token=` value: `{ iat, exp, scope }`, at most 30 days                                                        |
| `scopeAllows(scope, path)`                                                          | Segment-wise prefix check (`/lab/projects/foo` allows `/lab/projects/foo/x`, not `/lab/projects/foobar`)                  |
| `gate.ts`: `decide`, `safeNext`, `isLabPath`, `LAB_HEADERS`, `sessionCookieOptions` | The middleware's rules: open paths, scope check, safe `next`, cookie attributes, headers (ADR-035)                        |
| `access.ts`: `login`, `redeemInvite`, `LOGIN_RATE_LIMIT`                            | What `/lab/login` and `/lab/invite` do: rate limit, generic errors, session from password or invite (ADR-036)             |
| `builds.ts`: `resolveBuildFile`, `buildHref`, `BUILD_HEADERS`                       | Which `lab-builds/<name>/` file a `/lab/builds/…` path means (plain segments, known types only) and its headers (ADR-037) |
| `passwordHash.ts`: `hashPassword`, `verifyPasswordHash`, `isPasswordHash`           | The owner's password as a PBKDF2-SHA-256 hash, `pbkdf2-sha256$<rounds>$<salt>$<hash>` (ADR-074)                           |
| `google.ts`: `startGoogle`, `finishGoogle`, `googleReady`                           | Sign in with Google for one verified address: PKCE, nonce, a signed 10-minute state cookie (ADR-074)                      |
| `checkPassword(attempt, expected)`                                                  | SHA-256 both sides, then a constant-time compare; unset password never matches                                            |

Tokens: `base64url(claims).base64url(HMAC-SHA256)`, typed (`s` / `i`) so an invite can never be replayed as a session. Verification fails closed: short secrets throw, any doubt returns `{ ok: false, reason }`. Routes must answer generically and never echo the reason or the token.
