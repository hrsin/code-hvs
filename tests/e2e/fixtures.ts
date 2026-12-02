/**
 * Shared e2e fixture: pages start as a repeat visit (short loader) and `page.goto` resolves only
 * once the boot loader has gone, so shell tests never race the loader. The loader itself is
 * tested with the plain `@playwright/test` export in loader.spec.ts.
 */
import { test as base, expect, type Page } from '@playwright/test';

export async function loaderGone(page: Page): Promise<void> {
  await page.locator('[data-loader]').waitFor({ state: 'detached', timeout: 8000 });
}

export const test = base.extend({
  page: async ({ page }, use) => {
    await page.addInitScript(() => {
      try {
        sessionStorage.setItem('hvs:booted', '1');
      } catch {
        // ignore: the full loader still finishes within 6s
      }
    });
    const goto = page.goto.bind(page);
    page.goto = async (...args: Parameters<Page['goto']>) => {
      const response = await goto(...args);
      await loaderGone(page);
      return response;
    };
    await use(page);
  },
});

export { expect };
export type { Page } from '@playwright/test';
