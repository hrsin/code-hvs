/**
 * Contact form validation (Brief §11), shared by the browser (inline errors) and the server.
 * Two kinds of failure: a person's mistake (field errors to show) and a bot signal (honeypot
 * filled or the form sent faster than a person types), which the API answers with a quiet
 * "success" so bots learn nothing. Field messages are written for people.
 */
import { z } from '../zod';

export const SUBJECTS = ['job', 'collaboration', 'formula-student', 'other'] as const;
export type Subject = (typeof SUBJECTS)[number];
export const SUBJECT_LABELS: Record<Subject, string> = {
  job: 'Job opportunity',
  collaboration: 'Collaboration',
  'formula-student': 'Formula Student',
  other: 'Other',
};

export const LIMITS = {
  name: { min: 2, max: 80 },
  email: { max: 254 },
  message: { min: 20, max: 4000 },
  /** A person needs at least this long to fill the form in (ms since it was shown). */
  minElapsedMs: 3000,
} as const;

/** The honeypot field's name: plausible to a bot, hidden from people. */
export const HONEYPOT = 'website';

const oneLine = /^[^\r\n]*$/; // the name ends up in an email header: no line breaks

export const contactFields = {
  name: z
    .string()
    .trim()
    .min(LIMITS.name.min, `Please enter your name (at least ${LIMITS.name.min} characters).`)
    .max(LIMITS.name.max, `Please keep your name under ${LIMITS.name.max + 1} characters.`)
    .regex(oneLine, 'Please keep your name on one line.'),
  email: z
    .string()
    .trim()
    .max(LIMITS.email.max, 'That email address is too long.')
    .pipe(z.email('Please enter a valid email address, like name@example.com.')),
  subject: z.enum(SUBJECTS, 'Please choose what this is about.'),
  message: z
    .string()
    .trim()
    .min(
      LIMITS.message.min,
      `Please write a little more (at least ${LIMITS.message.min} characters).`,
    )
    .max(LIMITS.message.max, `Please keep it under ${LIMITS.message.max + 1} characters.`),
};

export type ContactField = keyof typeof contactFields;
export const CONTACT_FIELDS = Object.keys(contactFields) as ContactField[];

export const contactSchema = z.object({
  ...contactFields,
  [HONEYPOT]: z.string().max(0).optional().default(''),
  elapsedMs: z.number().int().min(LIMITS.minElapsedMs),
});

export type ContactInput = z.input<typeof contactSchema>;
export interface ContactMessage {
  name: string;
  email: string;
  subject: Subject;
  message: string;
}

export type ParseResult =
  | { ok: true; message: ContactMessage }
  | { ok: false; kind: 'invalid'; errors: Partial<Record<ContactField, string>> }
  | { ok: false; kind: 'bot' };

/** Bot signals first (they are never shown); then the first error per field. */
export function parseContact(input: unknown): ParseResult {
  const raw = (typeof input === 'object' && input !== null ? input : {}) as Record<string, unknown>;
  const honey = raw[HONEYPOT];
  const elapsed = raw.elapsedMs;
  if (
    (typeof honey === 'string' && honey.trim() !== '') ||
    (honey != null && typeof honey !== 'string')
  ) {
    return { ok: false, kind: 'bot' };
  }
  if (typeof elapsed !== 'number' || !Number.isFinite(elapsed) || elapsed < LIMITS.minElapsedMs) {
    return { ok: false, kind: 'bot' };
  }
  const result = contactSchema.safeParse({
    ...raw,
    [HONEYPOT]: '',
    elapsedMs: Math.round(elapsed),
  });
  if (result.success) {
    const { name, email, subject, message } = result.data;
    return { ok: true, message: { name, email, subject, message } };
  }
  const errors: Partial<Record<ContactField, string>> = {};
  for (const issue of result.error.issues) {
    const field = issue.path[0] as ContactField;
    if (CONTACT_FIELDS.includes(field)) errors[field] ??= issue.message;
  }
  return { ok: false, kind: 'invalid', errors };
}

/** One field's error message, or null when it is fine (inline validation in the browser). */
export function validateField(field: ContactField, value: unknown): string | null {
  const r = contactFields[field].safeParse(value);
  return r.success ? null : (r.error.issues[0]?.message ?? 'Please check this field.');
}
