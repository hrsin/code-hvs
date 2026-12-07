/**
 * Post-build step for the security headers (phase 11 T2, ADR-054). `vercel.json` is the single
 * source of truth. This script:
 *  1. copies its `headers` rules into `.vercel/output/config.json` as leading `continue` routes,
 *     so the deployed output carries them whatever Vercel does with vercel.json on a framework
 *     build, and the local server (scripts/serve-build.ts, e2e, LHCI) serves the same headers;
 *  2. fails the build if a built page has an inline script whose sha256 is not in the CSP
 *     `script-src`. Editing an inline script then breaks the build, not the live site.
 *
 * Usage: `node scripts/security-headers.ts` after `astro build` (wired into `build` / `verify`).
 */
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

export interface HeaderRule {
  source: string;
  headers: { key: string; value: string }[];
}
export interface OutputRoute {
  src?: string;
  headers?: Record<string, string>;
  continue?: boolean;
  [key: string]: unknown;
}

/**
 * vercel.json `source` → Build Output `src`. Only the regex-group form is allowed here
 * (`/(.*)`, `/(a|b)/(.*)`): path-to-regexp `:params` would need a real converter.
 */
export function sourceToSrc(source: string): string {
  if (/:[A-Za-z]/.test(source.replace(/\(\?[:!=]/g, ''))) {
    throw new Error(`security-headers: use regex groups, not :params, in "${source}"`);
  }
  return `^${source}$`;
}

export function toRoutes(rules: HeaderRule[]): OutputRoute[] {
  return rules.map((r) => ({
    src: sourceToSrc(r.source),
    headers: Object.fromEntries(r.headers.map((h) => [h.key, h.value])),
    continue: true,
  }));
}

/** Prepend the header routes; a re-run replaces the previous copy instead of stacking. */
export function mergeRoutes(routes: OutputRoute[], headerRoutes: OutputRoute[]): OutputRoute[] {
  const srcs = new Set(headerRoutes.map((r) => r.src));
  const rest = routes.filter((r) => !(r.continue && r.headers && srcs.has(r.src)));
  return [...headerRoutes, ...rest];
}

/** sha256 of every inline script the browser would execute (JSON data blocks don't count). */
export function inlineScriptHashes(html: string): string[] {
  const out: string[] = [];
  for (const m of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)) {
    const attrs = m[1] ?? '';
    if (/\bsrc\s*=/.test(attrs)) continue;
    const type = /\btype\s*=\s*"([^"]*)"/.exec(attrs)?.[1];
    if (type && type !== 'module' && type !== 'text/javascript') continue;
    out.push(
      `sha256-${createHash('sha256')
        .update(m[2] ?? '')
        .digest('base64')}`,
    );
  }
  return out;
}

export function cspScriptHashes(csp: string): Set<string> {
  const scriptSrc = csp
    .split(';')
    .map((d) => d.trim())
    .find((d) => d.startsWith('script-src '));
  return new Set([...(scriptSrc ?? '').matchAll(/'(sha\d+-[^']+)'/g)].map((m) => m[1]!));
}

export function cspOf(rules: HeaderRule[]): string {
  const csp = rules
    .flatMap((r) => r.headers)
    .find((h) => h.key.toLowerCase() === 'content-security-policy');
  if (!csp) throw new Error('security-headers: vercel.json has no Content-Security-Policy');
  return csp.value;
}

function htmlFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory()
      ? htmlFiles(join(dir, e.name))
      : e.name.endsWith('.html')
        ? [join(dir, e.name)]
        : [],
  );
}

/** Built pages whose inline scripts are missing from the CSP: `{ file, hash }[]`. */
export function missingHashes(staticDir: string, csp: string): { file: string; hash: string }[] {
  const allowed = cspScriptHashes(csp);
  return htmlFiles(staticDir).flatMap((file) =>
    inlineScriptHashes(readFileSync(file, 'utf8'))
      .filter((hash) => !allowed.has(hash))
      .map((hash) => ({ file, hash })),
  );
}

function main(root = process.cwd()): void {
  const rules = (
    JSON.parse(readFileSync(join(root, 'vercel.json'), 'utf8')) as { headers: HeaderRule[] }
  ).headers;
  const configPath = join(root, '.vercel/output/config.json');
  const config = JSON.parse(readFileSync(configPath, 'utf8')) as { routes: OutputRoute[] };
  config.routes = mergeRoutes(config.routes, toRoutes(rules));
  writeFileSync(configPath, `${JSON.stringify(config, null, 2)}\n`);

  const missing = missingHashes(join(root, '.vercel/output/static'), cspOf(rules));
  if (missing.length) {
    const hashes = [...new Set(missing.map((m) => m.hash))];
    console.error(
      `[security-headers] ${missing.length} inline script(s) not allowed by the CSP. ` +
        `Add to script-src in vercel.json (and drop stale hashes): ${hashes.map((h) => `'${h}'`).join(' ')}\n` +
        `  e.g. ${missing[0]!.file}`,
    );
    process.exit(1);
  }
  console.log(`[security-headers] ${rules.length} header rules → config.json; inline scripts OK`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
