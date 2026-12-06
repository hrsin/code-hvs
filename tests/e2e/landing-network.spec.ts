/**
 * `/` on a slow connection (phase 07 T8): text first, scene later. Chrome's "Slow 3G" profile
 * (2s latency, ~50 KB/s). The HTML (with the h1) arrives early, but the loader module can take
 * longer than the loader's 6s cap; the cap counts from navigation start (inline timer +
 * loaderController), so the text is uncovered by then and the scene fades in afterwards.
 */
import { expect, test } from '@playwright/test';

const SLOW_3G = {
  offline: false,
  latency: 2000,
  downloadThroughput: 50_000,
  uploadThroughput: 50_000,
};

test('slow 3G: the hero text is uncovered within the cap, before the scene is ready', async ({
  page,
  context,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'network throttling needs a CDP session (Chromium only)');
  test.setTimeout(150_000);
  await page.addInitScript(() => {
    const t: { text?: number; scene?: number } = {};
    (window as unknown as { __t: typeof t }).__t = t;
    // The loader comes after <main> in the HTML: only judge once it has been parsed.
    let seenLoader = false;
    const check = () => {
      const loader = document.querySelector<HTMLElement>('[data-loader]');
      seenLoader ||= !!loader;
      const covered =
        loader &&
        getComputedStyle(loader).display !== 'none' &&
        getComputedStyle(loader).visibility !== 'hidden';
      if (t.text === undefined && seenLoader && document.querySelector('h1') && !covered)
        t.text = performance.now();
      const state = document.querySelector('[data-scene-root]')?.getAttribute('data-scene-state');
      if (t.scene === undefined && state === 'ready') t.scene = performance.now();
      if (t.text === undefined || t.scene === undefined) requestAnimationFrame(check);
    };
    requestAnimationFrame(check);
  });
  const cdp = await context.newCDPSession(page);
  await cdp.send('Network.enable');
  await cdp.send('Network.emulateNetworkConditions', SLOW_3G);
  await page.goto('/', { waitUntil: 'commit' });

  const times = () =>
    page.evaluate(() => (window as unknown as { __t: { text?: number; scene?: number } }).__t);
  await expect.poll(async () => (await times()).text, { timeout: 30_000 }).toBeDefined();
  await expect(page.locator('h1')).toBeVisible();
  await expect.poll(async () => (await times()).scene, { timeout: 120_000 }).toBeDefined();
  const { text, scene } = await times();
  // The cap is 6s from navigation start (≈ 6.0s alone). Slack for a loaded machine running the
  // suite in parallel (8.4s seen with 16 workers and the scene specs); before the fix this was
  // 12–18s, so the bound still catches a regression.
  expect(text!).toBeLessThan(10_000);
  expect(scene!).toBeGreaterThan(text!);
});
