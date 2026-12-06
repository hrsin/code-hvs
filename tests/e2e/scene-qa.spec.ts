/**
 * Scene QA (phase 06 T11): the abuse cases. Every test fails on any console error or page error.
 * Memory over 20 navigations and waypoint landing need the dev-only handle, so they are checked
 * against `npm run dev` (see docs/SCENE.md → QA); the leak check of the engine itself is in
 * scene-engine.spec.ts.
 */
import { expect, test, type Page } from './fixtures';
import { clickNav } from './helpers/input';

test.use({ sceneQuality: 'auto' });
test.beforeEach(() => test.slow());

const root = (page: Page) => page.locator('[data-scene-root]');
const ready = (page: Page) =>
  expect(root(page)).toHaveAttribute('data-scene-state', 'ready', { timeout: 45_000 });

/** Collect console errors and uncaught exceptions for the whole test. */
function errors(page: Page): string[] {
  const out: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') out.push(m.text());
  });
  page.on('pageerror', (e) => out.push(String(e)));
  return out;
}

test('mouse look at the edges and off the window stays error-free', async ({ page }) => {
  const errs = errors(page);
  await page.goto('/');
  await ready(page);
  const { width, height } = page.viewportSize()!;
  for (const [x, y] of [
    [0, 0],
    [width - 1, 0],
    [width - 1, height - 1],
    [0, height - 1],
    [width / 2, height / 2],
  ] as const)
    await page.mouse.move(x, y, { steps: 4 });
  await page.dispatchEvent('html', 'mouseleave');
  await page.waitForTimeout(300);
  await expect(root(page)).toHaveAttribute('data-scene-state', 'ready');
  expect(errs).toEqual([]);
});

test('rapid route changes during a flight land on the last route', async ({ page }) => {
  const errs = errors(page);
  await page.goto('/');
  await ready(page);
  for (const label of ['Projects', 'Experience', 'Skills', 'Projects', 'Experience']) {
    await clickNav(page, label);
    await page.waitForTimeout(120); // well inside the ~1.2 s flight
  }
  await page.waitForURL('**/experience');
  await expect(page.locator('h1')).toHaveText('Experience');
  await expect(root(page)).toHaveAttribute('data-scene-dim', 'true');
  await page.waitForTimeout(1500);
  await expect(root(page)).toHaveAttribute('data-scene-state', 'ready');
  expect(errs).toEqual([]);
});

test('tab hide and show pauses and resumes without errors', async ({ page }) => {
  const errs = errors(page);
  await page.goto('/');
  await ready(page);
  const setHidden = (hidden: boolean) =>
    page.evaluate((h) => {
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => h });
      Object.defineProperty(document, 'visibilityState', {
        configurable: true,
        get: () => (h ? 'hidden' : 'visible'),
      });
      document.dispatchEvent(new Event('visibilitychange'));
    }, hidden);
  await setHidden(true);
  await page.waitForTimeout(400);
  await setHidden(false);
  await page.waitForTimeout(400);
  await expect(root(page)).toHaveAttribute('data-scene-state', 'ready');
  expect(errs).toEqual([]);
});

test('the loop pauses while the mobile menu covers the canvas (Brief §7.5)', async ({ page }) => {
  const errs = errors(page);
  // Count WebGL draw calls: the scene draws every frame while it runs, never while paused.
  await page.addInitScript(() => {
    const w = window as unknown as { __draws: number };
    w.__draws = 0;
    const proto = WebGL2RenderingContext.prototype;
    for (const name of ['drawElements', 'drawArrays'] as const) {
      const original = proto[name] as (...a: unknown[]) => void;
      (proto as unknown as Record<string, unknown>)[name] = function (
        this: unknown,
        ...a: unknown[]
      ) {
        w.__draws++;
        return original.apply(this, a);
      };
    }
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await ready(page);
  const drawsOver = async (ms: number) => {
    const before = await page.evaluate(() => (window as unknown as { __draws: number }).__draws);
    await page.waitForTimeout(ms);
    const after = await page.evaluate(() => (window as unknown as { __draws: number }).__draws);
    return after - before;
  };
  expect(await drawsOver(500)).toBeGreaterThan(0);

  await page.getByRole('button', { name: 'Open menu' }).click();
  await expect(page.locator('#nav-menu')).toHaveCSS('opacity', '1'); // fade finished: covered
  await page.waitForTimeout(200); // the frame already queued may still draw
  expect(await drawsOver(600)).toBe(0);

  await page.keyboard.press('Escape');
  await expect.poll(() => drawsOver(300), { timeout: 10_000 }).toBeGreaterThan(0);
  await expect(root(page)).toHaveAttribute('data-scene-state', 'ready');
  expect(errs).toEqual([]);
});

test('resizing desktop → phone → desktop resizes the drawing buffer', async ({ page }) => {
  const errs = errors(page);
  await page.goto('/');
  await ready(page);
  const buffer = () =>
    page.evaluate(() => {
      const c = document.querySelector('[data-scene-gl]') as HTMLCanvasElement;
      return { w: c.width, h: c.height, aspect: c.clientWidth / c.clientHeight };
    });
  const wide = await buffer();
  await page.setViewportSize({ width: 390, height: 844 });
  // The buffer follows on the next ResizeObserver callback, not with the viewport itself.
  // Under a loaded suite the ResizeObserver frame can come late: poll with headroom.
  const slow = { timeout: 15_000 };
  await expect.poll(async () => (await buffer()).aspect < 1, slow).toBe(true);
  await expect.poll(async () => (await buffer()).w, slow).toBeLessThan(wide.w);
  await page.setViewportSize({ width: 1280, height: 720 });
  await expect.poll(async () => (await buffer()).aspect > 1, slow).toBe(true);
  await expect(root(page)).toHaveAttribute('data-scene-state', 'ready');
  expect(errs).toEqual([]);
});

test.describe('reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });
  test('the scene boots and navigates with instant cuts', async ({ page }) => {
    const errs = errors(page);
    await page.goto('/');
    await ready(page);
    await clickNav(page, 'Skills');
    await page.waitForURL('**/skills');
    await expect(root(page)).toHaveAttribute('data-scene-state', 'ready');
    expect(errs).toEqual([]);
  });
});

for (const tier of ['low', 'medium', 'high'] as const) {
  test(`?quality=${tier} is honoured`, async ({ page }) => {
    const errs = errors(page);
    await page.goto(`/?quality=${tier}`);
    await ready(page);
    await expect(root(page)).toHaveAttribute('data-scene-tier', tier);
    expect(errs).toEqual([]);
  });
}
