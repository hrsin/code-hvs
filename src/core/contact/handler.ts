/**
 * The contact endpoint's logic, framework-free: rate limit → validate → (bots get a quiet
 * success) → send → a typed JSON answer. The Astro route only gathers inputs (body, client
 * key, env) and writes the response. Failures always carry a mailto so the visitor has a way
 * through; nothing here ever echoes configuration or provider errors.
 */
import type { ContactProvider } from './provider';
import type { RateLimiter } from './rateLimit';
import { parseContact, type ContactField } from './schema';

export type ContactResponse =
  | { ok: true }
  | { ok: false; error: 'bad_request'; mailto: string }
  | { ok: false; error: 'invalid'; fields: Partial<Record<ContactField, string>>; mailto: string }
  | { ok: false; error: 'rate_limited'; retryAfter: number; mailto: string }
  | { ok: false; error: 'unavailable'; mailto: string }
  | { ok: false; error: 'send_failed'; mailto: string };

export type ContactErrorCode = Exclude<ContactResponse, { ok: true }>['error'];

export interface HandledContact {
  status: number;
  body: ContactResponse;
  headers?: Record<string, string>;
}

export interface ContactDeps {
  limiter: RateLimiter;
  /** null when no provider may send (production without a key). */
  provider: ContactProvider | null;
  /** The owner's address for the fallback link. */
  email: string;
  /** Optional sink for server-side diagnostics (no message content, no secrets). */
  log?: (line: string) => void;
  /** Called once a message really went out (the analytics email count, ADR-075). Never fails the reply. */
  onSent?: () => void | Promise<void>;
}

export async function handleContact(
  readBody: () => Promise<unknown>,
  clientKey: string,
  deps: ContactDeps,
): Promise<HandledContact> {
  const mailto = `mailto:${deps.email}`;
  const gate = deps.limiter.check(clientKey);
  if (!gate.allowed) {
    const retryAfter = Math.ceil(gate.retryAfterMs / 1000);
    return {
      status: 429,
      body: { ok: false, error: 'rate_limited', retryAfter, mailto },
      headers: { 'Retry-After': String(retryAfter) },
    };
  }
  let input: unknown;
  try {
    input = await readBody();
  } catch {
    return { status: 400, body: { ok: false, error: 'bad_request', mailto } };
  }
  const parsed = parseContact(input);
  if (!parsed.ok && parsed.kind === 'bot') {
    deps.log?.('[contact] bot signal: answered quietly, nothing sent');
    return { status: 200, body: { ok: true } };
  }
  if (!parsed.ok) {
    return { status: 422, body: { ok: false, error: 'invalid', fields: parsed.errors, mailto } };
  }
  if (!deps.provider) return { status: 503, body: { ok: false, error: 'unavailable', mailto } };

  const sent = await deps.provider.send(parsed.message);
  if (sent.ok) {
    try {
      await deps.onSent?.();
    } catch {
      deps.log?.('[contact] could not count the sent message');
    }
    return { status: 200, body: { ok: true } };
  }
  deps.log?.(`[contact] ${deps.provider.name} failed: ${sent.reason}`);
  return sent.reason === 'rejected'
    ? { status: 500, body: { ok: false, error: 'send_failed', mailto } }
    : { status: 503, body: { ok: false, error: 'unavailable', mailto } };
}
