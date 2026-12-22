import { describe, expect, it, vi } from 'vitest';
import { mailtoHref, outcomeMessage, sendContact } from '@core/contact/client';

const payload = {
  name: 'Ada',
  email: 'ada@example.test',
  subject: 'job',
  message: 'Hello there, a long enough message.',
  website: '',
  elapsedMs: 5000,
};

const reply = (status: number, body: unknown) =>
  vi
    .fn()
    .mockResolvedValue(
      new Response(typeof body === 'string' ? body : JSON.stringify(body), { status }),
    );

describe('sendContact', () => {
  it('posts JSON and returns the typed answer', async () => {
    const fetchImpl = reply(200, { ok: true });
    expect(await sendContact(payload, { fetchImpl })).toEqual({ ok: true });
    const [url, init] = fetchImpl.mock.calls[0]!;
    expect(url).toBe('/api/contact');
    expect(init.method).toBe('POST');
    expect(JSON.parse(init.body)).toEqual(payload);
  });

  it('passes typed errors through', async () => {
    const body = { ok: false, error: 'invalid', fields: { name: 'x' }, mailto: 'mailto:a@b.c' };
    expect(await sendContact(payload, { fetchImpl: reply(422, body) })).toEqual(body);
  });

  it('turns a network failure or a foreign body into "network"', async () => {
    const down = vi.fn().mockRejectedValue(new TypeError('offline'));
    expect(await sendContact(payload, { fetchImpl: down })).toEqual({
      ok: false,
      error: 'network',
    });
    expect(await sendContact(payload, { fetchImpl: reply(502, '<html>') })).toEqual({
      ok: false,
      error: 'network',
    });
  });
});

describe('mailtoHref', () => {
  it('prefills the subject label and the message, signed', () => {
    const href = mailtoHref('me@example.test', {
      name: ' Ada ',
      subject: 'collaboration',
      message: 'Hi & thanks\nline two',
    });
    const url = new URL(href);
    expect(url.protocol).toBe('mailto:');
    expect(url.pathname).toBe('me@example.test');
    const q = new URLSearchParams(href.split('?')[1]!.replace(/\+/g, '%2B'));
    expect(q.get('subject')).toBe('Collaboration (via your portfolio)');
    expect(q.get('body')).toBe('Hi & thanks\nline two\n\n— Ada');
  });

  it('falls back to a generic subject and no body', () => {
    expect(mailtoHref('me@example.test')).toBe(
      'mailto:me@example.test?subject=Hello%20(via%20your%20portfolio)',
    );
  });
});

describe('outcomeMessage', () => {
  it('words every outcome', () => {
    expect(outcomeMessage({ ok: true })).toMatch(/sent/i);
    expect(
      outcomeMessage({ ok: false, error: 'rate_limited', retryAfter: 61, mailto: '' }),
    ).toMatch(/2 minutes/);
    expect(outcomeMessage({ ok: false, error: 'rate_limited', retryAfter: 5, mailto: '' })).toMatch(
      /1 minute,/,
    );
    for (const error of ['unavailable', 'send_failed', 'bad_request', 'network'] as const) {
      expect(outcomeMessage({ ok: false, error, mailto: '' } as never)).toMatch(
        /email me directly/,
      );
    }
  });
});
