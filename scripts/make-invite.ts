/**
 * Mint a lab invite link (phase 09 T3, ADR-036). Local CLI only: invites are never minted over
 * HTTP. Signs with LAB_SECRET from the environment or `.env.local`; prints only the URL.
 *
 *   node scripts/make-invite.ts --days 7 --scope /lab/projects/foo [--scope /lab/ui]
 *                               [--base https://code-hvs.com]
 *
 * The invite opens only the given scope paths (and below), for at most 30 days; the session
 * it becomes lasts at most 7 days and never outlives the invite.
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { INVITE_MAX_MS, isScopePath, MIN_SECRET_LENGTH, signInvite } from '../src/core/lab/auth.ts';

const DAY_MS = 24 * 60 * 60 * 1000;
const DEFAULT_BASE = 'https://code-hvs.com';

export interface InviteArgs {
  days: number;
  scope: string[];
  base: string;
}

/** Parse `--days N --scope P (repeatable) --base URL`; throws a usage error on anything else. */
export function parseArgs(argv: readonly string[]): InviteArgs {
  const args: InviteArgs = { days: 7, scope: [], base: DEFAULT_BASE };
  for (let i = 0; i < argv.length; i++) {
    const flag = argv[i];
    const value = argv[i + 1];
    if (value === undefined) throw new Error(`missing value for ${flag}`);
    if (flag === '--days') args.days = Number(value);
    else if (flag === '--scope') args.scope.push(value);
    else if (flag === '--base') args.base = value;
    else throw new Error(`unknown argument ${flag}`);
    i++;
  }
  if (!Number.isFinite(args.days) || args.days <= 0 || args.days * DAY_MS > INVITE_MAX_MS) {
    throw new Error(`--days must be more than 0 and at most ${INVITE_MAX_MS / DAY_MS}`);
  }
  if (args.scope.length === 0) throw new Error('at least one --scope is required');
  const bad = args.scope.find((s) => !isScopePath(s));
  if (bad) throw new Error(`--scope ${bad} is not a path under /lab (e.g. /lab/projects/foo)`);
  if (!/^https?:\/\/[^/]+$/.test(args.base)) {
    throw new Error('--base must be an origin like https://code-hvs.com');
  }
  return args;
}

/** LAB_SECRET from the environment, else from `.env.local` (simple KEY=value lines). */
export function readSecret(cwd = process.cwd()): string | undefined {
  if (process.env.LAB_SECRET) return process.env.LAB_SECRET;
  const file = join(cwd, '.env.local');
  if (!existsSync(file)) return undefined;
  for (const line of readFileSync(file, 'utf8').split(/\r?\n/)) {
    const m = /^\s*LAB_SECRET\s*=\s*(.*?)\s*$/.exec(line);
    if (m) return m[1]!.replace(/^(['"])(.*)\1$/, '$2');
  }
  return undefined;
}

export async function makeInviteUrl(args: InviteArgs, secret: string, now = Date.now()) {
  const token = await signInvite({ exp: now + args.days * DAY_MS, scope: args.scope }, secret, now);
  const url = new URL('/lab/invite', args.base);
  url.searchParams.set('token', token);
  return url.href;
}

async function main(argv: string[]) {
  let args: InviteArgs;
  try {
    args = parseArgs(argv);
  } catch (err) {
    console.error(`make-invite: ${(err as Error).message}`);
    console.error('usage: node scripts/make-invite.ts --days 7 --scope /lab/projects/foo');
    process.exit(2);
  }
  const secret = readSecret();
  if (!secret || secret.length < MIN_SECRET_LENGTH) {
    console.error(`make-invite: LAB_SECRET (${MIN_SECRET_LENGTH}+ chars) is not set.`);
    process.exit(1);
  }
  console.log(await makeInviteUrl(args, secret));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await main(process.argv.slice(2));
}
