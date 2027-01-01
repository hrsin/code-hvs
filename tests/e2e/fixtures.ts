/**
 * Shared e2e fixture: pages start as a repeat visit (short loader) and `page.goto` resolves only
 * once it is ready to use, so tests never race a loading screen.
 */
import { test as base, expect, type Page } from '@playwright/test';
import { HAS_CARD } from './card';
import { addLabSession } from './lab';

/**
 * The page can be used: the city has taken over (with 3D or without), or, on the pages with the
 * classic shell, the boot loader has gone. The 3D city is drawn in software here, so it gets more
 * time.
 */
export async function pageReady(page: Page, timeout = 10_000): Promise<void> {
  await page.waitForFunction(
    () => {
      if (document.getElementById('first')) return false; // the server's first screen: the app is on its way
      const city = document.documentElement.dataset.city;
      if (document.getElementById('city')) return city === 'ready' || city === 'flat';
      return !document.querySelector('[data-loader]');
    },
    null,
    { timeout },
  );
}

/**
 * How long the 3D city may take to start when it is drawn in software. It needs about 98 s on GitHub's runner
 * (shader compiles and the reflections drawn at start-up); on a real graphics card it is seconds.
 */
export const CITY_START = 180_000;
/**
 * For a test that starts the city and then uses it. GitHub's runners differ in speed by about half: the longest
 * of these take 4 to 5 minutes on a quick one, and were cut off at 6 on a slow one while still at work.
 */
export const CITY_TEST = 600_000;

/** Until the city has drawn a few more frames: seconds each in software, a moment on a graphics card. */
export async function drawn(page: Page): Promise<void> {
  await page.evaluate(async () => {
    const from = performance.now();
    for (let n = 0; n < 6 || performance.now() - from < 3000; n++)
      await new Promise(requestAnimationFrame);
  });
}

/** Not this browser's first visit: the page is there at once, without the opening (ADR-146). */
export const beenHere = (page: Page): Promise<unknown> =>
  page.addInitScript(() => localStorage.setItem('hvs:arrived', String(Date.now())));

/**
 * `sceneQuality`: specs run with the 3D city off (`hvs:quality` = off), so parallel workers
 * rendering software WebGL (SwiftShader) don't starve each other. Specs of the 3D city opt in with `test.use({ sceneQuality: 'auto' })`.
 * `labSession`: off by default, so the gate is exercised as a stranger sees it.
 */
export const test = base.extend<{
  sceneQuality: 'off' | 'auto';
  labSession: boolean;
  everyPixel: boolean;
}>({
  sceneQuality: ['off', { option: true }],
  /** For a test of the city's picture itself, or of the wheel: the page's full resolution in software too. */
  everyPixel: [false, { option: true }],
  /** In software the city is drawn at a quarter of the page's resolution. The page's own layout stays as it is. */
  deviceScaleFactor: async ({ sceneQuality, everyPixel, deviceScaleFactor }, use) =>
    use(sceneQuality === 'auto' && !everyPixel && !HAS_CARD ? 0.25 : deviceScaleFactor),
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
    await beenHere(page);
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
      await pageReady(page, sceneQuality === 'auto' ? CITY_START : 10_000);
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

/** The page's heading a visitor can reach: what is behind an open page stays mounted, but inert. */
export const heading = (page: Page) => page.locator('h1:not([inert] *)');
