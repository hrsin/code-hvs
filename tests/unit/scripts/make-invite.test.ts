// @vitest-environment node
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { makeInviteUrl, parseArgs, readSecret } from '../../../scripts/make-invite';
import { readContent } from '../../../scripts/content';
import { verifyInvite } from '@core/lab/auth';

const { profile } = readContent();
const SECRET = 'unit-test-lab-secret-0123456789-abcdef';

describe('make-invite', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('parses days, repeated scopes and base', () => {
    expect(
      parseArgs(['--days', '3', '--scope', '/lab/projects/foo', '--scope', '/lab/ui']),
    ).toEqual({
      days: 3,
      scope: ['/lab/projects/foo', '/lab/ui'],
      base: `https://${profile.domain}`,
    });
    expect(parseArgs(['--scope', '/lab', '--base', 'http://localhost:4322']).base).toBe(
      'http://localhost:4322',
    );
  });

  it.each([
    [[]],
    [['--scope', '/projects']],
    [['--scope', '/lab/../x']],
    [['--scope', '/lab', '--days', '31']],
    [['--scope', '/lab', '--days', '0']],
    [['--scope', '/lab', '--base', 'https://evil.example/path']],
    [['--scope']],
    [['--what', 'x']],
  ])('refuses %j', (argv) => expect(() => parseArgs(argv)).toThrow());

  it('prints a URL whose token verifies to the asked scope and lifetime', async () => {
    const now = 1_800_000_000_000;
    const url = new URL(
      await makeInviteUrl(
        { days: 2, scope: ['/lab/ui'], base: 'https://code-hvs.com' },
        SECRET,
        now,
      ),
    );
    expect(url.origin + url.pathname).toBe('https://code-hvs.com/lab/invite');
    const v = await verifyInvite(url.searchParams.get('token'), SECRET, now);
    expect(v.ok && v.claims).toEqual({ iat: now, exp: now + 2 * 86_400_000, scope: ['/lab/ui'] });
  });

  it('reads LAB_SECRET from the environment, else from .env.local', () => {
    const dir = mkdtempSync(join(tmpdir(), 'invite-'));
    vi.stubEnv('LAB_SECRET', '');
    expect(readSecret(dir)).toBeUndefined();
    writeFileSync(join(dir, '.env.local'), `OTHER=1\nLAB_SECRET="${SECRET}"\n`);
    expect(readSecret(dir)).toBe(SECRET);
    vi.stubEnv('LAB_SECRET', 'from-env');
    expect(readSecret(dir)).toBe('from-env');
  });
});
