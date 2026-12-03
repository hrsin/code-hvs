/**
 * Mermaid diagrams, pre-rendered (ADR-027).
 *
 * `npm run diagrams` scans the project Markdown for ```mermaid fences and renders each one that
 * has no SVG yet into `src/content/diagrams/<id>.svg` (id = hash of the source), themed from the
 * design tokens. It runs Mermaid CLI through npx (pinned, not a package dependency) in the
 * Chromium that Playwright already installs. Commit the SVGs: the site build only reads them.
 *
 * Flags: --check (exit 1 if any diagram is missing; renders nothing), --prune (delete SVGs no
 * fence uses), --in <dir> / --out <dir> (other folders, for trying it out).
 *
 * `astro.config.mjs` imports `readDiagram` / `onMissingDiagram` for the remark plugin.
 */
import { execFileSync } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import {
  findDiagrams,
  pendingFigureHtml,
  type Diagram,
} from '../src/core/content/markdown/mermaid.ts';

export const MERMAID_CLI = '@mermaid-js/mermaid-cli@12.2.0';
// cwd, not import.meta.url: Astro bundles its config (and this import) into a temp folder.
export const DIAGRAMS_DIR = join(process.cwd(), 'src/content/diagrams');
const PROJECTS_DIR = join(process.cwd(), 'src/content/projects');

export function readDiagram(id: string, dir = DIAGRAMS_DIR): string | undefined {
  const file = join(dir, `${id}.svg`);
  return existsSync(file) ? readFileSync(file, 'utf8') : undefined;
}

/** Dev shows the source with a flag; a build fails with the fix. */
export const onMissingDiagram =
  (mode: 'dev' | 'prod') =>
  (d: Diagram): string => {
    if (mode === 'dev') return pendingFigureHtml(d);
    throw new Error(
      `Mermaid diagram ${d.id}${d.title ? ` ("${d.title}")` : ''} has no SVG. Run \`npm run diagrams\` and commit src/content/diagrams.`,
    );
  };

function scan(dir: string): Diagram[] {
  const seen = new Map<string, Diagram>();
  for (const f of readdirSync(dir).filter((n) => n.endsWith('.md'))) {
    for (const d of findDiagrams(readFileSync(join(dir, f), 'utf8'))) seen.set(d.id, d);
  }
  return [...seen.values()];
}

async function mermaidConfig() {
  const { tokens } = await import('../src/design/generated/tokens.ts');
  const c = tokens.color;
  return {
    theme: 'base',
    themeVariables: {
      darkMode: true,
      background: c.bg,
      fontFamily: tokens.font.body,
      primaryColor: c['surface-2'],
      primaryTextColor: c.text,
      primaryBorderColor: c.primary,
      secondaryColor: c['surface-1'],
      tertiaryColor: c['surface-1'],
      lineColor: c['text-muted'],
      textColor: c.text,
      noteBkgColor: c['surface-1'],
      noteTextColor: c.text,
      noteBorderColor: c.amber,
    },
  };
}

async function render(diagrams: Diagram[], out: string) {
  const { chromium } = await import('@playwright/test');
  const work = mkdtempSync(join(tmpdir(), 'hvs-diagrams-'));
  try {
    writeFileSync(join(work, 'config.json'), JSON.stringify(await mermaidConfig()));
    writeFileSync(
      join(work, 'puppeteer.json'),
      JSON.stringify({ executablePath: chromium.executablePath(), args: ['--no-sandbox'] }),
    );
    for (const d of diagrams) {
      const input = join(work, `${d.id}.mmd`);
      const output = join(work, `${d.id}.svg`);
      writeFileSync(input, d.source);
      const args = ['--yes', MERMAID_CLI, '-q', '-b', 'transparent', '-I', `d-${d.id}`];
      args.push('-c', join(work, 'config.json'), '-p', join(work, 'puppeteer.json'));
      args.push('-i', input, '-o', output);
      execFileSync(
        'npx',
        args.map((a) => JSON.stringify(a)),
        {
          stdio: 'inherit',
          shell: true,
          env: { ...process.env, PUPPETEER_SKIP_DOWNLOAD: '1' },
        },
      );
      const svg = readFileSync(output, 'utf8').replace(/^<\?xml[^>]*>\s*/, '');
      writeFileSync(join(out, `${d.id}.svg`), svg);
      console.log(`rendered ${d.id}${d.title ? ` (${d.title})` : ''}`);
    }
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}

async function main(argv: string[]) {
  const opt = (name: string) => {
    const i = argv.indexOf(name);
    return i >= 0 ? argv[i + 1] : undefined;
  };
  const input = opt('--in') ?? PROJECTS_DIR;
  const out = opt('--out') ?? DIAGRAMS_DIR;
  mkdirSync(out, { recursive: true });
  const diagrams = scan(input);
  const missing = diagrams.filter((d) => readDiagram(d.id, out) === undefined);
  const used = new Set(diagrams.map((d) => `${d.id}.svg`));
  const orphans = readdirSync(out).filter((f) => f.endsWith('.svg') && !used.has(f));

  if (argv.includes('--check')) {
    if (missing.length) {
      console.error(`Missing diagram SVGs: ${missing.map((d) => d.id).join(', ')}`);
      process.exit(1);
    }
    console.log(`${diagrams.length} diagram(s), all rendered.`);
    return;
  }
  if (missing.length) await render(missing, out);
  if (argv.includes('--prune')) orphans.forEach((f) => rmSync(join(out, f)));
  else if (orphans.length) console.log(`Unused (keep or --prune): ${orphans.join(', ')}`);
  console.log(`${diagrams.length} diagram(s); ${missing.length} rendered now.`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await main(process.argv.slice(2));
}
