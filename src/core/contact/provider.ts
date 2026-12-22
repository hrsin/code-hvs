/**
 * The mail provider seam (Brief §11): the API route only knows `ContactProvider`, so Resend can
 * be swapped (or faked in tests). `chooseProvider` encodes the deployment rule: with a key, Resend;
 * without one, the console provider in dev and "unavailable" in production (the route answers
 * 503 with a mailto hint). Results never carry secrets.
 */
import { SUBJECT_LABELS, type ContactMessage } from './schema';

export type SendFailure = 'unavailable' | 'rejected' | 'network';
export type SendResult = { ok: true; id?: string } | { ok: false; reason: SendFailure };

export interface ContactProvider {
  readonly name: string;
  send(message: ContactMessage): Promise<SendResult>;
}

export interface OutgoingEmail {
  subject: string;
  text: string;
  replyTo: string;
}

/** The email the owner receives: subject names the topic and sender; reply goes to the sender. */
export function formatEmail(m: ContactMessage): OutgoingEmail {
  return {
    subject: `[code-hvs] ${SUBJECT_LABELS[m.subject]}: ${m.name}`,
    replyTo: m.email,
    text: [
      `From: ${m.name} <${m.email}>`,
      `Topic: ${SUBJECT_LABELS[m.subject]}`,
      '',
      m.message,
      '',
      '— Sent from the contact form on your portfolio',
    ].join('\n'),
  };
}

export interface ProviderEnv {
  apiKey?: string | undefined;
  to?: string | undefined;
  from?: string | undefined;
  /** true under `astro dev` / tests; false in a production build. */
  dev: boolean;
  /**
   * `CONTACT_PROVIDER=console`: log instead of sending even in a production build. For the e2e
   * run against `astro preview`; never set it on the live site (messages would only be logged).
   */
  force?: string | undefined;
}

export type ProviderChoice =
  | { kind: 'resend'; apiKey: string; to: string; from: string }
  | { kind: 'console' }
  | { kind: 'unavailable' };

/** Resend's shared test sender; a verified domain sender replaces it via CONTACT_FROM_EMAIL. */
export const DEFAULT_FROM = 'code-hvs contact <onboarding@resend.dev>';

export function chooseProvider(env: ProviderEnv): ProviderChoice {
  if (env.force?.trim() === 'console') return { kind: 'console' };
  const apiKey = env.apiKey?.trim();
  const to = env.to?.trim();
  if (apiKey && to) return { kind: 'resend', apiKey, to, from: env.from?.trim() || DEFAULT_FROM };
  return env.dev ? { kind: 'console' } : { kind: 'unavailable' };
}
