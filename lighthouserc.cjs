/**
 * Lighthouse CI (phase 10 T3, ADR-043). Brief §15 budgets as assertions, on the production build
 * served by scripts/serve-build.ts. This file is the mobile run (Lighthouse's default Moto G
 * emulation, slow 4G, 4x CPU); `lighthouserc.desktop.cjs` reuses it with the desktop preset.
 * `npm run lhci` runs both against a fresh build.
 *
 * Remote mode (phase 11 CI): `LHCI_BASE_URL=https://<preview>.vercel.app` audits a deployed URL
 * instead of starting the local server. `VERCEL_AUTOMATION_BYPASS_SECRET`, when set, is sent as
 * `x-vercel-protection-bypass` so a protected preview can be audited.
 *
 * Chrome: `CHROME_PATH` wins; otherwise Playwright's chrome-headless-shell (installed for e2e),
 * so every machine scores with the same engine. Its full Chromium can't be spawned by
 * chrome-launcher in some sandboxes (Windows "spawn UNKNOWN"), the headless shell can.
 */
const { existsSync, readdirSync } = require('node:fs');
const { basename, dirname, join } = require('node:path');
const { chromium } = require('@playwright/test');

/** Playwright's headless shell sits next to its Chromium: `<cache>/chromium_headless_shell-<rev>/`. */
function headlessShell() {
  const full = chromium.executablePath();
  let dir = dirname(full);
  while (!/^chromium-\d+$/.test(basename(dir))) {
    const up = dirname(dir);
    if (up === dir) return full;
    dir = up;
  }
  const rev = basename(dir).split('-')[1];
  const root = join(dirname(dir), `chromium_headless_shell-${rev}`);
  if (!existsSync(root)) return full;
  for (const sub of readdirSync(root)) {
    for (const exe of ['chrome-headless-shell.exe', 'chrome-headless-shell']) {
      const candidate = join(root, sub, exe);
      if (existsSync(candidate)) return candidate;
    }
  }
  return full;
}

const PORT = 4340;
const chromePath = process.env.CHROME_PATH || headlessShell();
const BASE = process.env.LHCI_BASE_URL?.replace(/\/$/, '');
const BYPASS = process.env.VERCEL_AUTOMATION_BYPASS_SECRET;
const PATHS = ['/', '/projects', '/projects/six-layer-ecu', '/contact'];

/** Local: serve the build. Remote: just open the deployed URLs. */
const target = BASE
  ? { url: PATHS.map((p) => `${BASE}${p}`) }
  : {
      startServerCommand: `node scripts/serve-build.ts --port ${PORT}`,
      startServerReadyPattern: 'localhost',
      url: PATHS.map((p) => `http://localhost:${PORT}${p}`),
    };

const skipAudits = BASE
  ? // Vercel previews send `X-Robots-Tag: noindex` on purpose; production does not.
    ['is-crawlable']
  : // The local server speaks HTTP/1.1; production (Vercel) serves HTTP/2+.
    ['uses-http2'];

/** @param {'mobile' | 'desktop'} formFactor */
const config = (formFactor) => ({
  ci: {
    collect: {
      ...target,
      numberOfRuns: 3,
      chromePath,
      settings: {
        ...(formFactor === 'desktop' ? { preset: 'desktop' } : {}),
        chromeFlags: '--headless --no-sandbox',
        skipAudits,
        ...(BYPASS ? { extraHeaders: { 'x-vercel-protection-bypass': BYPASS } } : {}),
      },
    },
    assert: {
      // Median of the runs per URL.
      aggregationMethod: 'median-run',
      assertions: {
        'categories:performance': ['error', { minScore: 0.85 }],
        'categories:accessibility': ['error', { minScore: 0.95 }],
        'categories:best-practices': ['error', { minScore: 0.95 }],
        'categories:seo': ['error', { minScore: 1 }],
        'largest-contentful-paint': ['error', { maxNumericValue: 2500 }],
        'cumulative-layout-shift': ['error', { maxNumericValue: 0.05 }],
        // INP needs real input; Total Blocking Time is Lighthouse's lab proxy for it.
        'total-blocking-time': ['warn', { maxNumericValue: 300 }],
        'errors-in-console': ['error', { minScore: 1 }],
      },
    },
    upload: {
      target: 'filesystem',
      outputDir: `.lighthouseci/${formFactor}`,
    },
  },
});

module.exports = config('mobile');
module.exports.config = config;
