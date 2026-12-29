// @vitest-environment node
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { PERSONAL_NAMES, PRIVATE_NAMES, readPrivate } from '@core/private/settings';
import { parseEnv } from '../../../../scripts/envFile';
import { report } from '../../../../scripts/check-private';

const tracked = execFileSync('git', ['ls-files', '-z'], { encoding: 'utf8' })
  .split('\0')
  .filter(Boolean);

describe('private settings', () => {
  it('reads every name once, into its group', () => {
    const asked: string[] = [];
    const s = readPrivate((name) => {
      asked.push(name);
      return `v:${name}`;
    });
    expect(asked.sort()).toEqual([...PRIVATE_NAMES].sort());
    expect(s.contact).toEqual({
      apiKey: 'v:RESEND_API_KEY',
      to: 'v:CONTACT_TO_EMAIL',
      from: 'v:CONTACT_FROM_EMAIL',
      force: 'v:CONTACT_PROVIDER',
    });
    expect(s.lab).toEqual({
      password: 'v:LAB_PASSWORD',
      secret: 'v:LAB_SECRET',
      user: 'v:LAB_USER',
      passwordHash: 'v:LAB_PASSWORD_HASH',
    });
    expect(s.google).toEqual({
      email: 'v:LAB_GOOGLE_EMAIL',
      clientId: 'v:GOOGLE_CLIENT_ID',
      clientSecret: 'v:GOOGLE_CLIENT_SECRET',
    });
    expect(s.analytics).toEqual({
      databaseUrl: 'v:DATABASE_URL',
      cronSecret: 'v:CRON_SECRET',
      inDev: 'v:ANALYTICS_IN_DEV',
    });
    expect(s.profiles).toEqual({ githubToken: 'v:GITHUB_TOKEN' });
  });

  it('counts a blank value as not set, and leaves others untouched', () => {
    expect(readPrivate(() => '  ').lab.password).toBeUndefined();
    expect(readPrivate(() => ' a b ').lab.password).toBe(' a b ');
  });

  it('.env.example offers the same names, all empty', () => {
    const example = parseEnv(readFileSync('.env.example', 'utf8'));
    const names = Object.keys(example).filter((n) => !n.startsWith('PUBLIC_FLAG_'));
    const expected = [...PRIVATE_NAMES, ...PERSONAL_NAMES].filter((n) => n !== 'CONTACT_PROVIDER');
    expect(names.sort()).toEqual(expected.sort());
    for (const n of names) expect(example[n]).toBe('');
  });

  it('the check names what is missing and never shows a value', () => {
    const out = report({ LAB_PASSWORD: 'hunter2', LAB_SECRET: 'short' }).join('\n');
    expect(out).toMatch(/LAB_PASSWORD +set/);
    expect(out).toMatch(/LAB_SECRET +TOO SHORT/);
    expect(out).toMatch(/RESEND_API_KEY +MISSING/);
    expect(out).toMatch(/DATABASE_URL +not set \(optional\)/);
    expect(out).toMatch(/CRON_SECRET +not set \(optional\)/);
    expect(out).not.toMatch(/hunter2|\bshort\b/);
    expect(report({ LAB_PASSWORD_HASH: 'hunter2' }).join('\n')).toMatch(
      /LAB_PASSWORD_HASH +NOT A HASH: make one with npm run lab-password/,
    );
  });
});

describe('what the public repository holds', () => {
  it('no private file', () => {
    expect(tracked.filter((f) => /(^|\/)\.env/.test(f))).toEqual(['.env.example']);
  });

  it('no phone number', () => {
    const texts = tracked.filter((f) =>
      /\.(md|json|ts|tsx|mjs|cjs|js|astro|html|txt|ya?ml)$/.test(f),
    );
    const found = texts.filter((f) => {
      try {
        return /\+91[\s-]?\d{5}/.test(readFileSync(f, 'utf8'));
      } catch {
        return false; // deleted here but not committed yet
      }
    });
    expect(found).toEqual([]);
  });
});
