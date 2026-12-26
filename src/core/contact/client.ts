/**
 * The browser side of the contact API, without the DOM: post the form, turn any outcome
 * (including a network failure or a non-JSON answer) into a typed response, word it for people,
 * and build the prefilled mailto that every failure offers.
 */
import type { ContactResponse } from './handler';
import { SUBJECT_LABELS, type Subject } from './schema';

export const CONTACT_ENDPOINT = '/api/contact';

export interface ContactPayload {
  name: string;
  email: string;
  subject: string;
  message: string;
  website: string;
  elapsedMs: number;
}

/** Network down, timeout, or a body that is not one of ours. */
export type ClientOutcome = ContactResponse | { ok: false; error: 'network' };

function isContactResponse(v: unknown): v is ContactResponse {
  if (typeof v !== 'object' || v === null) return false;
  const r = v as { ok?: unknown; error?: unknown };
  return r.ok === true || (r.ok === false && typeof r.error === 'string');
}

export async function sendContact(
  payload: ContactPayload,
  { endpoint = CONTACT_ENDPOINT, fetchImpl = fetch, timeoutMs = 15_000 } = {},
): Promise<ClientOutcome> {
  try {
    const res = await fetchImpl(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(timeoutMs),
    });
    const body: unknown = await res.json().catch(() => null);
    return isContactResponse(body) ? body : { ok: false, error: 'network' };
  } catch {
    return { ok: false, error: 'network' };
  }
}

/** A mailto that carries what the visitor already wrote, so a failure costs them nothing. */
export function mailtoHref(
  email: string,
  draft: { name?: string; subject?: string; message?: string } = {},
): string {
  const label = SUBJECT_LABELS[draft.subject as Subject];
  const subject = label ? `${label} (via your portfolio)` : 'Hello (via your portfolio)';
  const body = [draft.message?.trim(), draft.name?.trim() ? `— ${draft.name.trim()}` : '']
    .filter(Boolean)
    .join('\n\n');
  const query = [`subject=${encodeURIComponent(subject)}`];
  if (body) query.push(`body=${encodeURIComponent(body)}`);
  return `mailto:${email}?${query.join('&')}`;
}

/** The status line for an outcome. */
export function outcomeMessage(outcome: ClientOutcome): string {
  if (outcome.ok) return 'Message sent. Thank you, I will reply by email.';
  switch (outcome.error) {
    case 'invalid':
      return 'Please fix the highlighted fields.';
    case 'rate_limited': {
      const minutes = Math.max(1, Math.ceil(outcome.retryAfter / 60));
      return `Too many messages from here. Please try again in ${minutes} minute${minutes === 1 ? '' : 's'}, or email me directly.`;
    }
    case 'unavailable':
      return 'The form is offline right now. Please email me directly; your message is filled in.';
    case 'network':
      return 'Could not reach the server. Check your connection, or email me directly.';
    case 'bad_request':
    case 'send_failed':
      return 'Something went wrong sending that. Please email me directly; your message is filled in.';
  }
}
