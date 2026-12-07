import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  cspOf,
  cspScriptHashes,
  type HeaderRule,
  inlineScriptHashes,
  mergeRoutes,
  missingHashes,
  sourceToSrc,
  toRoutes,
} from '../../../scripts/security-headers.ts';

const rules = (
  JSON.parse(readFileSync(join(process.cwd(), 'vercel.json'), 'utf8')) as { headers: HeaderRule[] }
).headers;
const header = (key: string) =>
  rules.flatMap((r) => r.headers).find((h) => h.key.toLowerCase() === key.toLowerCase())?.value;

const tmpDirs: string[] = [];
afterEach(() => tmpDirs.splice(0).forEach((d) => rmSync(d, { recursive: true, force: true })));

describe('security-headers', () => {
  it('turns vercel.json sources into anchored Build Output regexes', () => {
    expect(sourceToSrc('/(.*)')).toBe('^/(.*)$');
    const lab = new RegExp(sourceToSrc('/((?!lab(?:/|$)).*)'));
    expect(lab.test('/projects')).toBe(true);
    expect(lab.test('/laboratory')).toBe(true);
    expect(lab.test('/lab')).toBe(false);
    expect(lab.test('/lab/login')).toBe(false);
    expect(() => sourceToSrc('/blog/:slug')).toThrow(/regex groups/);
  });

  it('prepends header routes once, even when run twice', () => {
    const base = [{ handle: 'filesystem' }, { src: '^/api/contact/?$', dest: '_render' }];
    const once = mergeRoutes(base, toRoutes(rules));
    const twice = mergeRoutes(once, toRoutes(rules));
    expect(twice).toEqual(once);
    expect(once.slice(0, rules.length).every((r) => r.continue)).toBe(true);
    expect(once.slice(rules.length)).toEqual(base);
  });

  it('hashes executable inline scripts only', () => {
    const html = `<script>a()</script><script type="module">b()</script>
      <script src="/x.js"></script><script type="application/ld+json">{}</script>
      <script type="application/json" data-scene-data>{}</script>`;
    expect(inlineScriptHashes(html)).toHaveLength(2);
  });

  it('reports a built page whose inline script is not in the CSP', () => {
    const dir = mkdtempSync(join(tmpdir(), 'csp-'));
    tmpDirs.push(dir);
    mkdirSync(join(dir, 'a'));
    writeFileSync(join(dir, 'a/index.html'), '<script>ok()</script><script>new()</script>');
    const [ok] = inlineScriptHashes('<script>ok()</script>');
    const missing = missingHashes(dir, `default-src 'self'; script-src 'self' '${ok}'`);
    expect(missing.map((m) => m.hash)).toEqual(inlineScriptHashes('<script>new()</script>'));
  });

  it('keeps the policy strict: no unsafe-eval or inline script, no framing by others', () => {
    const csp = cspOf(rules);
    const scriptSrc = csp.split(';').find((d) => d.trim().startsWith('script-src '))!;
    expect(scriptSrc).not.toMatch(/'unsafe-eval'|'unsafe-inline'/);
    expect(cspScriptHashes(csp).size).toBeGreaterThan(0);
    expect(csp).toMatch(/object-src 'none'/);
    expect(csp).toMatch(/frame-ancestors 'self'/);
    expect(header('Strict-Transport-Security')).toMatch(/max-age=\d{8}/);
    expect(header('X-Content-Type-Options')).toBe('nosniff');
    expect(header('Permissions-Policy')).toMatch(/gyroscope=\(self\)/);
  });
});
