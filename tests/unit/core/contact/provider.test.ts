import { describe, expect, it, vi } from 'vitest';
import { createConsoleProvider } from '@core/contact/console';
import { chooseProvider, DEFAULT_FROM, formatEmail } from '@core/contact/provider';
import { createResendProvider, RESEND_ENDPOINT } from '@core/contact/resend';
import type { ContactMessage } from '@core/contact/schema';

const MSG: ContactMessage = {
  name: 'Ada',
  email: 'ada@example.com',
  subject: 'formula-student',
  message: 'Loved the BMS write-up; can we talk?',
};
const KEY = 're_test_SECRET_123';

describe('formatEmail', () => {
  it('names the topic and sender; replies go to the sender', () => {
    const e = formatEmail(MSG);
    expect(e.subject).toBe('[code-hvs] Formula Student: Ada');
    expect(e.replyTo).toBe('ada@example.com');
    expect(e.text).toContain('From: Ada <ada@example.com>');
    expect(e.text).toContain(MSG.message);
  });
});

describe('chooseProvider', () => {
  it('Resend with a key and an inbox; console in dev without; unavailable in production', () => {
    expect(chooseProvider({ apiKey: KEY, to: 'me@x.io', dev: false })).toEqual({
      kind: 'resend',
      apiKey: KEY,
      to: 'me@x.io',
      from: DEFAULT_FROM,
    });
    expect(
      chooseProvider({ apiKey: KEY, to: 'me@x.io', from: ' A <a@x.io> ', dev: true }),
    ).toMatchObject({ from: 'A <a@x.io>' });
    expect(chooseProvider({ dev: true })).toEqual({ kind: 'console' });
    expect(chooseProvider({ apiKey: '  ', to: 'me@x.io', dev: false })).toEqual({
      kind: 'unavailable',
    });
    expect(chooseProvider({ apiKey: KEY, dev: false })).toEqual({ kind: 'unavailable' }); // no inbox
  });
});

describe('console provider', () => {
  it('logs the formatted email and succeeds', async () => {
    const log = vi.fn();
    const r = await createConsoleProvider(log).send(MSG);
    expect(r).toEqual({ ok: true, id: 'console-1' });
    expect(log.mock.calls[0]![0]).toContain('Subject: [code-hvs] Formula Student: Ada');
  });
});

describe('Resend provider', () => {
  const respond = (status: number, body: unknown = {}) =>
    vi.fn(async () => new Response(JSON.stringify(body), { status }));

  it('POSTs the email with the key only in the Authorization header', async () => {
    const fetch = respond(200, { id: 'em_1' });
    const p = createResendProvider({ apiKey: KEY, to: 'me@x.io', from: DEFAULT_FROM, fetch });
    expect(await p.send(MSG)).toEqual({ ok: true, id: 'em_1' });
    const [url, init] = fetch.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe(RESEND_ENDPOINT);
    expect(init.method).toBe('POST');
    expect((init.headers as Record<string, string>).Authorization).toBe(`Bearer ${KEY}`);
    const body = JSON.parse(init.body as string);
    expect(body).toMatchObject({
      to: ['me@x.io'],
      reply_to: 'ada@example.com',
      from: DEFAULT_FROM,
    });
    expect(init.body).not.toContain(KEY);
  });

  it('maps failures without leaking the key', async () => {
    const send = (fetch: typeof globalThis.fetch) =>
      createResendProvider({ apiKey: KEY, to: 'me@x.io', from: DEFAULT_FROM, fetch }).send(MSG);
    expect(await send(respond(429))).toEqual({ ok: false, reason: 'unavailable' });
    expect(await send(respond(503))).toEqual({ ok: false, reason: 'unavailable' });
    expect(await send(respond(401, { message: `bad key ${KEY}` }))).toEqual({
      ok: false,
      reason: 'rejected',
    });
    expect(await send(respond(422))).toEqual({ ok: false, reason: 'rejected' });
    const boom = vi.fn(async () => {
      throw new Error(`socket closed ${KEY}`);
    });
    const r = await send(boom);
    expect(r).toEqual({ ok: false, reason: 'network' });
    expect(JSON.stringify(r)).not.toContain(KEY);
    expect(await send(respond(200, 'not json'))).toEqual({ ok: true });
  });
});
