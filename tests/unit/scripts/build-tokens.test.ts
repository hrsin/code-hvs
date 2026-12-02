import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { buildTokens, GENERATED_DIR, renderCss, renderTs } from '../../../scripts/build-tokens.ts';
import { loadTokenSet, TOKENS_DIR } from '../../../scripts/tokens.load.ts';
import { resolveTokens } from '../../../scripts/tokens.schema.ts';

const tmpDirs: string[] = [];
afterEach(() => tmpDirs.splice(0).forEach((d) => rmSync(d, { recursive: true, force: true })));

describe('build-tokens', () => {
  it('changing one JSON value changes the generated CSS var', () => {
    const dir = mkdtempSync(join(tmpdir(), 'tokens-'));
    tmpDirs.push(dir);
    const src = join(dir, 'tokens');
    cpSync(TOKENS_DIR, src, { recursive: true });
    const colorPath = join(src, 'color.json');
    const color = JSON.parse(readFileSync(colorPath, 'utf8'));
    color.primitive.neutral['950'] = '#123456';
    writeFileSync(colorPath, JSON.stringify(color));

    const out = join(dir, 'out');
    buildTokens(src, out);
    const css = readFileSync(join(out, 'tokens.css'), 'utf8');
    expect(css).toContain('--color-bg: #123456;');
    expect(readFileSync(join(out, 'tokens.ts'), 'utf8')).toContain("bg: '#123456'");
  });

  it('zeroes every duration under prefers-reduced-motion', () => {
    const css = renderCss(resolveTokens(loadTokenSet()));
    const reduced = css.slice(css.indexOf('@media (prefers-reduced-motion: reduce)'));
    for (const k of ['instant', 'fast', 'base', 'slow', 'cinematic']) {
      expect(reduced).toContain(`--dur-${k}: 0ms;`);
    }
    expect(css.startsWith('/* DO NOT EDIT.')).toBe(true);
  });

  it('committed generated files are up to date with the JSON', () => {
    const t = resolveTokens(loadTokenSet());
    expect(readFileSync(join(GENERATED_DIR, 'tokens.css'), 'utf8')).toBe(renderCss(t));
    expect(readFileSync(join(GENERATED_DIR, 'tokens.ts'), 'utf8')).toBe(renderTs(t));
  });

  it('exports numeric durations', () => {
    expect(renderTs(resolveTokens(loadTokenSet()))).toContain('fast: 150,');
  });
});
