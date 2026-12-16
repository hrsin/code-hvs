import type { Page } from '@playwright/test';

/** Console errors and uncaught exceptions for the whole test. */
export function trackErrors(page: Page): string[] {
  const out: string[] = [];
  page.on('console', (m) => {
    // Chromium's note about the Permissions-Policy header, the same on every page.
    if (m.type() === 'error' && !/Permissions-Policy header/.test(m.text())) out.push(m.text());
  });
  page.on('pageerror', (e) => out.push(String(e)));
  return out;
}
