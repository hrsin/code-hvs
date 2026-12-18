// @vitest-environment node
import { pbkdf2Sync } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import {
  hashPassword,
  isPasswordHash,
  PBKDF2_ITERATIONS,
  verifyPasswordHash,
} from '@core/lab/passwordHash';

const b64url = (b: Uint8Array) => Buffer.from(b).toString('base64url');
const quick = { iterations: 1000 };

describe('password hashes', () => {
  it('new hashes use PBKDF2-SHA-256, 600000 rounds, a 16-byte salt and a 32-byte hash', async () => {
    expect(PBKDF2_ITERATIONS).toBe(600_000);
    expect(await hashPassword('pw')).toMatch(/^pbkdf2-sha256\$600000\$[\w-]{22}\$[\w-]{43}$/);
  });

  it('matches an independent PBKDF2 for a fixed salt', async () => {
    const salt = new Uint8Array(16).fill(7);
    const expected = pbkdf2Sync('correct horse', Buffer.from(salt), 1000, 32, 'sha256');
    expect(await hashPassword('correct horse', { ...quick, salt })).toBe(
      `pbkdf2-sha256$1000$${b64url(salt)}$${b64url(expected)}`,
    );
  });

  it('salts every hash, and each verifies', async () => {
    const a = await hashPassword('pw', quick);
    const b = await hashPassword('pw', quick);
    expect(a).not.toBe(b);
    expect(await verifyPasswordHash('pw', a)).toBe(true);
    expect(await verifyPasswordHash('pw', b)).toBe(true);
  });

  it('refuses a wrong, empty, non-string or overlong attempt, and a malformed hash', async () => {
    const h = await hashPassword('pw', quick);
    for (const attempt of ['pW', '', undefined, 42, ['pw'], 'x'.repeat(1025)]) {
      expect(await verifyPasswordHash(attempt, h)).toBe(false);
    }
    expect(await verifyPasswordHash('pw', 'pbkdf2-sha256$1000$abc')).toBe(false);
  });

  it('knows a hash from anything else', async () => {
    const good = await hashPassword('pw', quick);
    expect(isPasswordHash(good)).toBe(true);
    const [, , salt, hash] = good.split('$');
    for (const bad of [
      `pbkdf2-sha256$999$${salt}$${hash}`,
      `pbkdf2-sha1$1000$${salt}$${hash}`,
      `pbkdf2-sha256$1000$${salt}$${hash!.slice(4)}`,
      `pbkdf2-sha256$1000$AAAA$${hash}`,
      `pbkdf2-sha256$1e3$${salt}$${hash}`,
      'hunter2',
      '',
    ]) {
      expect(isPasswordHash(bad)).toBe(false);
    }
  });
});
