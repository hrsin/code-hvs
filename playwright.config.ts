import { defineConfig, devices } from '@playwright/test';

// Runs against the production build (Vercel output served by scripts/serve-build.ts) so e2e
// sees what ships, on-demand routes included.
const PORT = 4322;

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  // A quarter of the logical cores: the scene specs render WebGL in software (SwiftShader), and
  // at the default (half) they starve timers and rAF in the other specs' timing checks.
  workers: '25%',
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  use: { baseURL: `http://localhost:${PORT}`, trace: 'on-first-retry' },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: `npm run build && npm run preview -- --port ${PORT}`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
    // The contact route logs instead of sending (a production build has no Resend key here).
    env: { CONTACT_PROVIDER: 'console' },
  },
});
