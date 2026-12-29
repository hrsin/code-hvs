/**
 * Static checks on `.github/workflows/ci.yml` (phase 11 T1). `act` isn't available locally, so
 * this is the syntax check: the file parses, the matrix expressions hold valid JSON, and the main
 * branch matrix covers every Playwright project (a new project can't silently skip CI).
 */
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';

const ROOT = process.cwd();
const workflow = parse(readFileSync(`${ROOT}/.github/workflows/ci.yml`, 'utf8')) as {
  on: Record<string, unknown>;
  jobs: Record<
    string,
    {
      name?: string;
      if?: string;
      needs?: string | string[];
      steps: { uses?: string; with?: Record<string, string> }[];
      strategy?: { matrix: { include: string } };
    }
  >;
};

type Job = { project: string; browser: string; tests: string };

/** Pull the two JSON literals out of the `fromJSON(pr && '[…]' || '[…]')` matrix expression. */
function matrices(): {
  pr: Job[];
  main: Job[];
} {
  const include = workflow.jobs.e2e?.strategy?.matrix.include ?? '';
  const literals = [...include.matchAll(/'(\[.*?\])'/g)].map((m) => JSON.parse(m[1]!));
  expect(literals).toHaveLength(2);
  return { pr: literals[0], main: literals[1] };
}

const playwrightProjects = [
  ...readFileSync(`${ROOT}/playwright.config.ts`, 'utf8').matchAll(/\bname: '([\w-]+)',\s*use:/g),
].map((m) => m[1]);

describe('ci.yml', () => {
  it('runs on push to main, pull requests and Vercel deployment events', () => {
    expect(Object.keys(workflow.on).sort()).toEqual(['deployment_status', 'pull_request', 'push']);
  });

  it('runs chromium only on pull requests', () => {
    expect(new Set(matrices().pr.map((m) => m.project))).toEqual(new Set(['chromium']));
  });

  it('runs every Playwright project on main, installing the right engine', () => {
    const { main } = matrices();
    expect(playwrightProjects.length).toBeGreaterThan(0);
    expect([...new Set(main.map((m) => m.project))].sort()).toEqual([...playwrightProjects].sort());
    const engine: Record<string, string> = { 'iphone-14': 'webkit', 'pixel-7': 'chromium' };
    for (const { project, browser } of main) expect(browser).toBe(engine[project] ?? project);
  });

  it('leaves no test out where a project is split over several jobs', () => {
    for (const jobs of Object.values(matrices()))
      for (const project of new Set(jobs.map((j) => j.project))) {
        const tests = jobs.filter((j) => j.project === project).map((j) => j.tests);
        if (tests.length === 1) {
          expect(tests).toEqual(['']);
          continue;
        }
        // Both halves are there, and each has every one of its shards.
        for (const half of ['city-scene', '--grep-invert=city-scene']) {
          const parts = tests.filter((t) => t === half || t.startsWith(`${half} --shard=`));
          const n = parts.length;
          expect(parts).toEqual(
            n === 1 ? [half] : parts.map((_, i) => `${half} --shard=${i + 1}/${n}`),
          );
          expect(n).toBeGreaterThan(0);
        }
        expect(
          tests.every((t) => /^(--grep-invert=)?city-scene( --shard=\d+\/\d+)?$/.test(t)),
        ).toBe(true);
      }
  });

  it('has one check that waits for all the others, for the branch protection', () => {
    const { checks } = workflow.jobs;
    expect(checks?.name).toContain("'all checks passed'");
    expect(checks?.if).toMatch(/^always\(\)/); // or a failed job would skip it, and skipped counts as passed
    expect(checks?.needs).toEqual(
      Object.keys(workflow.jobs).filter((j) => j !== 'checks' && j !== 'lhci'),
    );
  });

  it('pins every action to a major version and reads Node from .nvmrc', () => {
    expect(existsSync(`${ROOT}/.nvmrc`)).toBe(true);
    for (const job of Object.values(workflow.jobs)) {
      for (const step of job.steps) {
        if (step.uses) expect(step.uses).toMatch(/^[\w-]+\/[\w-]+@v\d+$/);
        if (step.uses?.startsWith('actions/setup-node')) {
          expect(step.with).toMatchObject({ 'node-version-file': '.nvmrc', cache: 'npm' });
        }
      }
    }
  });
});
