/**
 * Shared e2e fixture: pages start as a repeat visit (short loader) and `page.goto` resolves only
 * once the boot loader has gone, so shell tests never race the loader. The loader itself is
 * tested with the plain `@playwright/test` export in loader.spec.ts.
 */
import { test as base, expect, type Page } from '@playwright/test';

/** Scene specs render software WebGL here (SwiftShader), so boot gets more headroom. */
export async function loaderGone(page: Page, timeout = 8000): Promise<void> {
  await page.locator('[data-loader]').waitFor({ state: 'detached', timeout });
}

/**
 * `sceneQuality`: shell specs run with the 3D scene off (`hvs:quality` = off), so six parallel
 * workers rendering software WebGL (SwiftShader) don't starve the shell's timing tests.
 * Scene specs opt in with `test.use({ sceneQuality: 'auto' })`.
 */
export const test = base.extend<{ sceneQuality: 'off' | 'auto' }>({
  sceneQuality: ['off', { option: true }],
  page: async ({ page, sceneQuality }, use) => {
    await page.addInitScript((quality) => {
      try {
        sessionStorage.setItem('hvs:booted', '1');
        if (quality === 'off') localStorage.setItem('hvs:quality', 'off');
      } catch {
        // ignore: the full loader still finishes within 6s
      }
    }, sceneQuality);
    const goto = page.goto.bind(page);
    page.goto = async (...args: Parameters<Page['goto']>) => {
      const response = await goto(...args);
      await loaderGone(page, sceneQuality === 'auto' ? 30_000 : 8000);
      return response;
    };
    await use(page);
  },
});

export { expect };
export type { Page } from '@playwright/test';
