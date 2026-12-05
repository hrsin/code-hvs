import { describe, expect, it } from 'vitest';
import { HONEYPOT, LIMITS, parseContact, validateField } from '@core/contact/schema';

const valid = {
  name: '  Ada Lovelace ',
  email: 'ada@example.com',
  subject: 'job',
  message: 'Hello! I would like to talk about a firmware role.',
  [HONEYPOT]: '',
  elapsedMs: 5000,
};

describe('parseContact', () => {
  it('accepts a valid message, trimmed, without the anti-bot fields', () => {
    expect(parseContact(valid)).toEqual({
      ok: true,
      message: {
        name: 'Ada Lovelace',
        email: 'ada@example.com',
        subject: 'job',
        message: valid.message,
      },
    });
  });

  it('name: 2–80 characters after trimming, one line', () => {
    const err = (name: string) => parseContact({ ...valid, name });
    expect(err(' A ')).toMatchObject({
      kind: 'invalid',
      errors: { name: expect.stringMatching(/at least 2/) },
    });
    expect(err('A'.repeat(LIMITS.name.max)).ok).toBe(true);
    expect(err('A'.repeat(LIMITS.name.max + 1))).toMatchObject({ kind: 'invalid' });
    expect(err('Ada\r\nBcc: x@y.z')).toMatchObject({
      errors: { name: expect.stringMatching(/one line/) },
    });
  });

  it('email must be valid and not absurdly long', () => {
    for (const email of ['', 'ada', 'ada@', '@example.com', 'a b@example.com']) {
      expect(parseContact({ ...valid, email }), email).toMatchObject({
        kind: 'invalid',
        errors: { email: expect.any(String) },
      });
    }
    expect(parseContact({ ...valid, email: `${'a'.repeat(250)}@x.io` })).toMatchObject({
      kind: 'invalid',
    });
  });

  it('subject must be one of the options', () => {
    expect(parseContact({ ...valid, subject: 'spam' })).toMatchObject({
      errors: { subject: 'Please choose what this is about.' },
    });
    for (const subject of ['collaboration', 'formula-student', 'other']) {
      expect(parseContact({ ...valid, subject }).ok).toBe(true);
    }
  });

  it('message: 20–4000 characters after trimming', () => {
    expect(parseContact({ ...valid, message: `   ${'x'.repeat(19)}   ` })).toMatchObject({
      errors: { message: expect.stringMatching(/at least 20/) },
    });
    expect(parseContact({ ...valid, message: 'x'.repeat(20) }).ok).toBe(true);
    expect(parseContact({ ...valid, message: 'x'.repeat(4000) }).ok).toBe(true);
    expect(parseContact({ ...valid, message: 'x'.repeat(4001) })).toMatchObject({
      kind: 'invalid',
    });
  });

  it('collects the first error of every bad field at once', () => {
    const r = parseContact({ ...valid, name: '', email: 'x', message: 'short' });
    expect(r.ok).toBe(false);
    expect(Object.keys((r as { errors: object }).errors).sort()).toEqual([
      'email',
      'message',
      'name',
    ]);
  });

  it('bot signals win over field errors: honeypot filled, too fast, or no timing', () => {
    expect(parseContact({ ...valid, [HONEYPOT]: 'http://spam' })).toEqual({
      ok: false,
      kind: 'bot',
    });
    expect(parseContact({ ...valid, name: '', [HONEYPOT]: 'x' })).toEqual({
      ok: false,
      kind: 'bot',
    });
    expect(parseContact({ ...valid, [HONEYPOT]: 42 })).toEqual({ ok: false, kind: 'bot' });
    expect(parseContact({ ...valid, elapsedMs: LIMITS.minElapsedMs - 1 })).toEqual({
      ok: false,
      kind: 'bot',
    });
    expect(parseContact({ ...valid, elapsedMs: '9000' })).toEqual({ ok: false, kind: 'bot' });
    expect(parseContact({ ...valid, elapsedMs: Number.NaN })).toEqual({ ok: false, kind: 'bot' });
    expect(parseContact({ ...valid, elapsedMs: LIMITS.minElapsedMs }).ok).toBe(true);
    expect(parseContact({ ...valid, [HONEYPOT]: '   ' }).ok).toBe(true); // whitespace autofill
  });

  it('non-objects are treated as bots, not crashes', () => {
    expect(parseContact(null)).toEqual({ ok: false, kind: 'bot' });
    expect(parseContact('name=x')).toEqual({ ok: false, kind: 'bot' });
  });
});

describe('validateField', () => {
  it('returns null when fine, else the message', () => {
    expect(validateField('email', 'ada@example.com')).toBeNull();
    expect(validateField('email', 'nope')).toMatch(/valid email/);
    expect(validateField('subject', '')).toBe('Please choose what this is about.');
  });
});
