import { describe, expect, it } from 'vitest';
import { CONTACT_RATE_LIMIT, createRateLimiter } from '@core/contact/rateLimit';

function clock(start = 1_000_000) {
  let t = start;
  return { now: () => t, advance: (ms: number) => (t += ms) };
}

describe('sliding-window rate limiter', () => {
  it('allows `limit` hits per window per key, then denies with a retry time', () => {
    const c = clock();
    const rl = createRateLimiter({ limit: 3, windowMs: 1000, now: c.now });
    expect(rl.check('a')).toEqual({ allowed: true, remaining: 2, retryAfterMs: 0 });
    c.advance(100);
    rl.check('a');
    c.advance(100);
    expect(rl.check('a').remaining).toBe(0);
    c.advance(100);
    expect(rl.check('a')).toEqual({ allowed: false, remaining: 0, retryAfterMs: 700 });
    expect(rl.check('b').allowed).toBe(true); // other clients unaffected
  });

  it('slides: each old hit frees a slot as it leaves the window (no fixed reset)', () => {
    const c = clock();
    const rl = createRateLimiter({ limit: 2, windowMs: 1000, now: c.now });
    rl.check('a'); // t=0
    c.advance(600);
    rl.check('a'); // t=600
    c.advance(300);
    expect(rl.check('a').allowed).toBe(false); // t=900: both still inside
    c.advance(100);
    expect(rl.check('a').allowed).toBe(true); // t=1000: the first left
    expect(rl.check('a').allowed).toBe(false); // 600 and 1000 inside
  });

  it('denied attempts do not extend the lockout', () => {
    const c = clock();
    const rl = createRateLimiter({ limit: 1, windowMs: 1000, now: c.now });
    rl.check('a');
    for (let i = 0; i < 5; i++) {
      c.advance(150);
      rl.check('a');
    }
    c.advance(250); // t=1000
    expect(rl.check('a').allowed).toBe(true);
  });

  it('bounds memory: the least recently seen key is dropped', () => {
    const c = clock();
    const rl = createRateLimiter({ limit: 1, windowMs: 10_000, now: c.now, maxKeys: 2 });
    rl.check('a');
    rl.check('b');
    rl.check('a'); // denied, but 'a' is now the most recently seen
    rl.check('c'); // evicts 'b'
    expect(rl.check('a').allowed).toBe(false); // kept, still limited
    expect(rl.check('b').allowed).toBe(true); // forgotten, so allowed again
    rl.reset();
    expect(rl.check('a').allowed).toBe(true);
  });

  it('contact defaults: 5 per 10 minutes', () => {
    expect(CONTACT_RATE_LIMIT).toEqual({ limit: 5, windowMs: 600_000 });
  });
});
