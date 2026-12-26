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
    const split = [1, 2, 3, 4].map((i) => `city-scene --shard=${i}/4`);
    for (const jobs of Object.values(matrices()))
      for (const project of new Set(jobs.map((j) => j.project))) {
        const tests = jobs.filter((j) => j.project === project).map((j) => j.tests);
        expect([[''], [...split, '--grep-invert=city-scene']]).toContainEqual(tests);
      }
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
