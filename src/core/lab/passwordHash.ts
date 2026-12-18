/**
 * The owner's lab password, stored only as a salted, slow hash (fix list 5a, ADR-074):
 * `pbkdf2-sha256$<iterations>$<salt b64url>$<hash b64url>`. Web Crypto only; `npm run
 * lab-password` makes one. PBKDF2 rather than Argon2 because Web Crypto has it and the
 * project takes no new dependency for it.
 */
import { fromBase64Url, timingSafeEqual, toBase64Url } from './auth.ts';

export const PBKDF2_ITERATIONS = 600_000;
const PREFIX = 'pbkdf2-sha256';
const MIN_ITERATIONS = 1000;
const SALT_BYTES = 16;
const HASH_BYTES = 32;
const MAX_ATTEMPT = 1024;

const enc = new TextEncoder();

async function derive(password: string, salt: Uint8Array<ArrayBuffer>, iterations: number) {
  const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, [
    'deriveBits',
  ]);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations },
    key,
    HASH_BYTES * 8,
  );
  return new Uint8Array(bits);
}

interface Parsed {
  iterations: number;
  salt: Uint8Array<ArrayBuffer>;
  hash: Uint8Array<ArrayBuffer>;
}

function parse(stored: string): Parsed | null {
  const parts = stored.split('$');
  if (parts.length !== 4 || parts[0] !== PREFIX || !/^\d+$/.test(parts[1]!)) return null;
  const iterations = Number(parts[1]);
  const salt = fromBase64Url(parts[2]!);
  const hash = fromBase64Url(parts[3]!);
  if (!Number.isSafeInteger(iterations) || iterations < MIN_ITERATIONS) return null;
  if (!salt || salt.length < SALT_BYTES || !hash || hash.length !== HASH_BYTES) return null;
  return { iterations, salt, hash };
}

export const isPasswordHash = (stored: string): boolean => parse(stored) !== null;

export async function hashPassword(
  password: string,
  opts: { iterations?: number; salt?: Uint8Array } = {},
): Promise<string> {
  const iterations = opts.iterations ?? PBKDF2_ITERATIONS;
  const salt = new Uint8Array(opts.salt ?? crypto.getRandomValues(new Uint8Array(SALT_BYTES)));
  const hash = await derive(password, salt, iterations);
  return `${PREFIX}$${iterations}$${toBase64Url(salt)}$${toBase64Url(hash)}`;
}

/** Constant-time check of an attempt against a stored hash; anything odd is simply false. */
export async function verifyPasswordHash(attempt: unknown, stored: string): Promise<boolean> {
  const p = parse(stored);
  if (!p || typeof attempt !== 'string' || !attempt || attempt.length > MAX_ATTEMPT) return false;
  return timingSafeEqual(await derive(attempt, p.salt, p.iterations), p.hash);
}
