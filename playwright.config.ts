import { defineConfig, devices } from '@playwright/test';
import { HAS_CARD } from './tests/e2e/card';
import { TEST_LAB_ENV } from './tests/e2e/lab';

// Runs against the production build (Vercel output served by scripts/serve-build.ts) so e2e
// sees what ships, on-demand routes included.
// `E2E_PORT` keeps two worktrees apart: on the same port, one's tests would run against the other's site.
const PORT = Number(process.env.E2E_PORT ?? 4322);
const ONLY = process.env.E2E_PROJECTS?.split(',').map((s) => s.trim());

const CARD = HAS_CARD
  ? { launchOptions: { args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu'] } }
  : {};

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  // A quarter of the logical cores: the scene specs render WebGL in software (SwiftShader), and
  // at the default (half) they starve timers and rAF in the other specs' timing checks.
  workers: '25%',
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  // CI lists every test with its time, and keeps an HTML report too; the workflow uploads it when a run fails.
  reporter: process.env.CI ? [['github'], ['list'], ['html', { open: 'never' }]] : 'list',
  use: { baseURL: `http://localhost:${PORT}`, trace: 'on-first-retry' },
  // Brief §15 browsers: desktop Chromium (Chrome/Edge), Firefox, WebKit (Safari), plus phone
  // emulation for iOS Safari and Chrome Android (phase 10 T5, ADR-045). Chromium-only specs
  // (CDP throttling, SwiftShader scene timing) skip themselves elsewhere with a reason.
  // `E2E_PROJECTS=chromium,webkit` narrows the set (e.g. a machine that cannot launch one of
  // them); CI runs them all.
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'], ...CARD } },
    {
      name: 'firefox',
      use: {
        ...devices['Desktop Firefox'],
        // Headless Firefox on a GPU-less Linux runner blocklists WebGL ("WebGL2 is unavailable"),
        // so every scene spec failed in CI; force its software path like Chromium's SwiftShader.
        launchOptions: { firefoxUserPrefs: { 'webgl.force-enabled': true } },
      },
    },
    { name: 'webkit', use: { ...devices['Desktop Safari'] } },
    { name: 'iphone-14', use: { ...devices['iPhone 14'] } },
    {
      name: 'pixel-7',
      use: { ...devices['Pixel 7'], ...CARD },
      // The same engine as `chromium`: what sets its own window and has no touch branch runs there only (ADR-130).
      testIgnore: ['**/contrast.spec.ts', '**/city-load.spec.ts'],
      grepInvert: /@once/,
    },
  ].filter((p) => !ONLY || ONLY.includes(p.name)),
  webServer: {
    command: `npm run build && npm run preview -- --port ${PORT}`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
    // The contact route logs instead of sending (a production build has no Resend key here);
    // the lab gate gets test-only secrets (tests/e2e/lab.ts), never the owner's.
    env: { CONTACT_PROVIDER: 'console', ...TEST_LAB_ENV },
  },
});
