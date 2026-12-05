/**
 * Resend over its REST API with `fetch` (no SDK dependency, ADR-030). Failures map to what the
 * route needs to tell the visitor: `unavailable` (rate-limited / Resend down: try later),
 * `rejected` (bad key, unverified sender: the owner must fix config), `network` (timeout).
 * The API key is only ever sent in the Authorization header; it is never returned or logged.
 */
import { formatEmail, type ContactProvider } from './provider';

export const RESEND_ENDPOINT = 'https://api.resend.com/emails';

export interface ResendOptions {
  apiKey: string;
  to: string;
  from: string;
  fetch?: typeof fetch;
  timeoutMs?: number;
}

export function createResendProvider(opts: ResendOptions): ContactProvider {
  const doFetch = opts.fetch ?? globalThis.fetch;
  const timeoutMs = opts.timeoutMs ?? 8000;
  return {
    name: 'resend',
    async send(message) {
      const email = formatEmail(message);
      let res: Response;
      try {
        res = await doFetch(RESEND_ENDPOINT, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${opts.apiKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            from: opts.from,
            to: [opts.to],
            reply_to: email.replyTo,
            subject: email.subject,
            text: email.text,
          }),
          signal: AbortSignal.timeout(timeoutMs),
        });
      } catch {
        return { ok: false, reason: 'network' };
      }
      if (res.ok) {
        const body = (await res.json().catch(() => ({}))) as { id?: unknown };
        return typeof body.id === 'string' ? { ok: true, id: body.id } : { ok: true };
      }
      if (res.status === 429 || res.status >= 500) return { ok: false, reason: 'unavailable' };
      return { ok: false, reason: 'rejected' };
    },
  };
}
