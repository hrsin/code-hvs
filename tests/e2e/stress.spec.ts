/**
 * Motion & view integrity under abuse (phase 10 T4). Each case ends with `expectIntact`: the
 * right page, one of everything, nothing transparent, transformed, shifted or stuck hidden,
 * no busy flags or scroll lock left behind, and no console or page errors.
 */
import { test as plain } from '@playwright/test';
import { expect, test, type Page } from './fixtures';
import { expectIntact, trackErrors } from './helpers/integrity';
import { scrollAsUser } from './helpers/input';

const ROUTES = [
  { path: '/projects', label: 'Projects', h1: 'Projects' },
  { path: '/experience', label: 'Experience', h1: 'Experience' },
  { path: '/skills', label: 'Skills', h1: 'Skills' },
] as const;

const navLink = (page: Page, label: string) =>
  page.getByRole('navigation', { name: 'Primary' }).getByRole('link', { name: label, exact: true });

/**
 * Ten nav clicks inside three seconds, never waiting for a navigation to finish. Raw mouse
 * clicks at the links' (persisted, fixed) positions: a real user clicks whatever is under the
 * pointer, mid-animation or not, and locator round-trips would make the harness the bottleneck.
 * `timed: false` where software WebGL (SwiftShader) slows every round-trip anyway.
 */
async function clickStorm(page: Page, timed = true) {
  const order = [0, 1, 2, 0, 2, 1, 0, 1, 2, 1] as const;
  const points = [];
  for (const r of ROUTES) {
    const b = (await navLink(page, r.label).boundingBox())!;
    points.push({ x: b.x + b.width / 2, y: b.y + b.height / 2 });
  }
  const start = Date.now();
  for (const i of order) {
    await page.mouse.click(points[i]!.x, points[i]!.y);
    await page.waitForTimeout(150);
  }
  // The budget times the harness's own clicks. A shared CI runner adds ~40 ms per Playwright
  // round-trip, so CI allows 4.5 s for the same ten clicks (phase 11; the app is not the bottleneck).
  if (timed) expect(Date.now() - start).toBeLessThan(process.env.CI ? 4500 : 3000);
  return ROUTES[order.at(-1)!];
}

test.use({ viewport: { width: 1280, height: 800 } });

test('10 nav clicks in 3 s land intact on the last one', async ({ page }) => {
  const errors = trackErrors(page);
  await page.goto('/');
  const last = await clickStorm(page);
  await expectIntact(page, last);
  expect(errors).toEqual([]);
});

test('a nav click while the view transition snapshot shows is not lost', async ({ page }) => {
  const errors = trackErrors(page);
  await page.goto('/');
  // Flag the exact window in which Chrome hit-tests every click to <html> (ADR-044).
  await page.evaluate(() => {
    const w = window as unknown as { __vtActive: boolean };
    w.__vtActive = false;
    const start = document.startViewTransition.bind(document);
    document.startViewTransition = ((cb: ViewTransitionUpdateCallback) => {
      const vt = start(cb);
      w.__vtActive = true;
      void vt.finished.finally(() => (w.__vtActive = false));
      return vt;
    }) as typeof document.startViewTransition;
  });
  const box = (await navLink(page, 'Skills').boundingBox())!;
  await navLink(page, 'Projects').click({ noWaitAfter: true });
  await page.waitForFunction(
    () => (window as unknown as { __vtActive: boolean }).__vtActive,
    null,
    {
      polling: 1,
    },
  );
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await expectIntact(page, { path: '/skills', h1: 'Skills' });
  expect(errors).toEqual([]);
});

test('back/forward spam settles on the right page', async ({ page }) => {
  const errors = trackErrors(page);
  // Two site entries ahead of '/': if WebKit drops every forward, five backs from skills must
  // still land on a page of the site, not on the context's initial about:blank.
  await page.goto('/contact');
  await page.goto('/');
  for (const r of ROUTES) {
    await navLink(page, r.label).click();
    await page.waitForURL(`**${r.path}`);
  }
  // history: contact → / → projects → experience → skills. Spam without waiting.
  for (const dir of ['back', 'back', 'forward', 'back', 'back', 'forward', 'back', 'forward'])
    await page.evaluate((d) => (d === 'back' ? history.back() : history.forward()), dir);
  // Net −2 from skills (index 3) → index 1, projects, if every call lands. Browsers may coalesce
  // or drop history calls made before the previous traversal commits (WebKit does), so the claim
  // is: wherever history settled, that page is intact (never a mix of two pages).
  await page.waitForTimeout(1500);
  const settled = new URL(page.url()).pathname;
  const start = [
    { path: '/contact', h1: 'Contact' },
    { path: '/', h1: 'Harshvardhan Singh' },
  ];
  const route = [...start, ...ROUTES].find((r) => r.path === settled)!;
  expect(route, `settled on ${settled}`).toBeDefined();
  await expectIntact(page, route);
  expect(errors).toEqual([]);
});

test('resizing during a transition', async ({ page }) => {
  const errors = trackErrors(page);
  await page.goto('/');
  await navLink(page, 'Experience').click({ noWaitAfter: true });
  for (const [w, h] of [
    [390, 844],
    [1920, 1080],
    [768, 1024],
    [1280, 800],
  ])
    await page.setViewportSize({ width: w, height: h });
  await expectIntact(page, { path: '/experience', h1: 'Experience' });
  // Mid-transition at phone width, then back to desktop: the mobile menu must stay closed.
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.getByRole('button', { name: 'Open menu' }).click();
  await page
    .locator('#nav-menu')
    .getByRole('link', { name: 'Skills' })
    .click({ noWaitAfter: true });
  await page.setViewportSize({ width: 1280, height: 800 });
  await expectIntact(page, { path: '/skills', h1: 'Skills' });
  expect(errors).toEqual([]);
});

test('reduced motion switched on and off mid-session', async ({ page }) => {
  const errors = trackErrors(page);
  await page.goto('/');
  await navLink(page, 'Projects').click({ noWaitAfter: true });
  await page.emulateMedia({ reducedMotion: 'reduce' }); // while the transition runs
  await expectIntact(page, { path: '/projects', h1: 'Projects' });
  await navLink(page, 'Skills').click();
  await expectIntact(page, { path: '/skills', h1: 'Skills' });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/'); // the landing page's scroll-driven reveals, with motion back on
  await navLink(page, 'Experience').click();
  await expectIntact(page, { path: '/experience', h1: 'Experience' });
  expect(errors).toEqual([]);
});

test('6× CPU throttle: a click storm still lands intact', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'CPU throttling needs a CDP session (Chromium only)');
  test.slow();
  const errors = trackErrors(page);
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 6 });
  await page.goto('/');
  for (const label of ['Projects', 'Experience', 'Skills', 'Projects', 'Experience']) {
    await navLink(page, label).click({ noWaitAfter: true });
    await page.waitForTimeout(250);
  }
  await expectIntact(page, { path: '/experience', h1: 'Experience' });
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  expect(errors).toEqual([]);
});

// First visit (no fixture): the full boot loader runs.
plain('scrolling and wheeling during the boot loader', async ({ page }) => {
  const errors = trackErrors(page);
  await page.addInitScript(() => localStorage.setItem('hvs:quality', 'off'));
  await page.goto('/', { waitUntil: 'commit' });
  await page.locator('[data-loader]').waitFor({ state: 'attached' });
  for (let i = 0; i < 6; i++) {
    await scrollAsUser(page, 600);
    await page.keyboard.press('PageDown').catch(() => {});
    await page.waitForTimeout(100);
  }
  await page.locator('[data-loader]').waitFor({ state: 'detached', timeout: 8000 });
  await expectIntact(page, { path: '/', h1: 'Harshvardhan Singh' });
  expect(errors).toEqual([]);
});

test.describe('with the 3D scene', () => {
  test.use({ sceneQuality: 'auto' });
  test.beforeEach(() => test.slow());

  test('tab hidden during a flight, then shown', async ({ page }) => {
    const errors = trackErrors(page);
    await page.goto('/');
    const root = page.locator('[data-scene-root]');
    await expect(root).toHaveAttribute('data-scene-state', 'ready', { timeout: 45_000 });
    const setHidden = (hidden: boolean) =>
      page.evaluate((h) => {
        Object.defineProperty(document, 'hidden', { configurable: true, get: () => h });
        Object.defineProperty(document, 'visibilityState', {
          configurable: true,
          get: () => (h ? 'hidden' : 'visible'),
        });
        document.dispatchEvent(new Event('visibilitychange'));
      }, hidden);
    await navLink(page, 'Projects').click({ noWaitAfter: true });
    await page.waitForTimeout(150); // mid-flight
    await setHidden(true);
    await page.waitForTimeout(1500); // longer than the flight
    await setHidden(false);
    await expectIntact(page, { path: '/projects', h1: 'Projects' });
    await expect(root).toHaveAttribute('data-scene-state', 'ready');
    await expect(page.locator('html')).toHaveAttribute('data-waypoint', 'projects');
    expect(errors).toEqual([]);
  });

  test('click storm with the scene running', async ({ page }) => {
    const errors = trackErrors(page);
    await page.goto('/');
    await expect(page.locator('[data-scene-root]')).toHaveAttribute('data-scene-state', 'ready', {
      timeout: 45_000,
    });
    const last = await clickStorm(page, false);
    await expectIntact(page, last);
    await expect(page.locator('html')).toHaveAttribute('data-waypoint', last.path.slice(1));
    expect(errors).toEqual([]);
  });
});
