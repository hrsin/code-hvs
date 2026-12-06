/**
 * Shared e2e fixture: pages start as a repeat visit (short loader) and `page.goto` resolves only
 * once the boot loader has gone, so shell tests never race the loader. The loader itself is
 * tested with the plain `@playwright/test` export in loader.spec.ts.
 */
import { test as base, expect, type Page } from '@playwright/test';
import { addLabSession } from './lab';

/** Scene specs render software WebGL here (SwiftShader), so boot gets more headroom. */
export async function loaderGone(page: Page, timeout = 8000): Promise<void> {
  await page.locator('[data-loader]').waitFor({ state: 'detached', timeout });
}

/**
 * `sceneQuality`: shell specs run with the 3D scene off (`hvs:quality` = off), so six parallel
 * workers rendering software WebGL (SwiftShader) don't starve the shell's timing tests.
 * Scene specs opt in with `test.use({ sceneQuality: 'auto' })`.
 * `labSession`: off by default, so the gate is exercised as a stranger sees it.
 */
export const test = base.extend<{ sceneQuality: 'off' | 'auto'; labSession: boolean }>({
  sceneQuality: ['off', { option: true }],
  /** Specs that open `/lab/**` opt in: the context gets a signed owner session (tests/e2e/lab.ts). */
  labSession: [false, { option: true }],
  page: async ({ page, sceneQuality, labSession, baseURL, browserName }, use) => {
    if (labSession) await addLabSession(page.context(), baseURL!);
    // Safari's Tab skips links unless "Press Tab to highlight each item" is on; Option+Tab is its
    // link-inclusive Tab. Keyboard specs press 'Tab' and mean what a Safari user gets with ⌥Tab.
    if (browserName === 'webkit' && process.platform === 'darwin') {
      const press = page.keyboard.press.bind(page.keyboard);
      page.keyboard.press = (key, options) =>
        press(
          key.replace(/^(Shift\+)?Tab$/, (_, shift = '') => `Alt+${shift}Tab`),
          options,
        );
    }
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

/**
 * Playwright's Windows WebKit build moves Tab focus to buttons and fields only, never links, with
 * or without Option (Safari's link-inclusive ⌥Tab has no equivalent there). Keyboard-order specs
 * skip it; Chromium and Firefox cover them, and macOS WebKit gets the ⌥Tab mapping above.
 */
export const tabSkipsLinks = (browserName: string) =>
  browserName === 'webkit' && process.platform === 'win32';
export const TAB_SKIPS_LINKS = "Windows WebKit's Tab never focuses links (ADR-045)";

export { expect };
export type { Page } from '@playwright/test';
