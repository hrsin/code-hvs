import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { expect, test, type Page } from './fixtures';
import { clickNav } from './helpers/input';

test.use({ sceneQuality: 'auto' });
// The full world renders in software WebGL in CI/headless (SwiftShader): give every test 3×.
test.beforeEach(() => test.slow());

const root = (page: Page) => page.locator('[data-scene-root]');
const ready = (page: Page) =>
  expect(root(page)).toHaveAttribute('data-scene-state', 'ready', { timeout: 45_000 });

test('the canvas mounts once and survives navigation (same element, no re-creation)', async ({
  page,
}) => {
  await page.goto('/');
  await ready(page);
  await page.evaluate(() => {
    (
      document.querySelector('[data-scene-gl]') as HTMLCanvasElement & { __probe?: number }
    ).__probe = 7;
  });
  for (const label of ['Projects', 'Experience', 'Skills']) {
    await clickNav(page, label);
    await page.waitForURL(`**/${label.toLowerCase()}`);
    await expect(page.locator('h1')).toBeVisible();
  }
  const probe = await page.evaluate(() => {
    const all = document.querySelectorAll('[data-scene-gl]');
    return {
      count: all.length,
      probe: (all[0] as HTMLCanvasElement & { __probe?: number }).__probe,
    };
  });
  expect(probe).toEqual({ count: 1, probe: 7 });
  await expect(root(page)).toHaveAttribute('data-scene-state', 'ready');
});

test('initial JS excludes three.js and stays within the §15 budget', async () => {
  // With an on-demand route (/api/contact) Astro writes the static site to dist/client.
  const dist = 'dist/client';
  const html = readFileSync(join(dist, 'index.html'), 'utf8');
  const entries = [
    ...html.matchAll(/<script[^>]+src="([^"]+\.js)"/g),
    ...html.matchAll(/<link[^>]+rel="modulepreload"[^>]+href="([^"]+\.js)"/g),
  ].map((m) => m[1]!);
  // Follow static imports only (dynamic import() is the lazy path).
  const seen = new Set<string>();
  const queue = [...entries];
  while (queue.length) {
    const url = queue.shift()!;
    if (seen.has(url)) continue;
    seen.add(url);
    const code = readFileSync(join(dist, url), 'utf8');
    const dir = url.slice(0, url.lastIndexOf('/') + 1);
    for (const m of code.matchAll(
      /(?:^|[;}\s])(?:import|export)\s*(?:[\w*{}\s,$]+from\s*)?["'](\.{1,2}\/[^"']+\.js)["']/g,
    )) {
      queue.push(new URL(m[1]!, `http://x${dir}`).pathname);
    }
  }
  let gzip = 0;
  let raw = 0;
  for (const url of seen) {
    const code = readFileSync(join(dist, url));
    raw += code.length;
    gzip += gzipSync(code).length;
    expect(code.includes('WebGLRenderer'), `${url} must not contain three`).toBe(false);
  }
  test.info().annotations.push({
    type: 'initial-js',
    description: `${seen.size} files, ${(raw / 1024).toFixed(1)} KB raw, ${(gzip / 1024).toFixed(1)} KB gzip: ${[...seen].join(', ')}`,
  });
  expect(gzip).toBeLessThan(120 * 1024);
});

/** Records every script body the page fetches; `hasEngine()` says whether three.js was among them. */
function watchScripts(page: Page) {
  const bodies: Promise<string>[] = [];
  page.on('response', (res) => {
    if (res.request().resourceType() === 'script') bodies.push(res.text().catch(() => ''));
  });
  return {
    hasEngine: async () => (await Promise.all(bodies)).some((b) => b.includes('WebGLRenderer')),
  };
}

test('?quality=off: no canvas, no engine download; the still fallback shows with a note', async ({
  page,
}) => {
  const scripts = watchScripts(page);
  await page.goto('/?quality=off');
  await expect(root(page)).toHaveAttribute('data-scene-state', 'fallback');
  expect(await scripts.hasEngine(), 'three.js must not be fetched on the off tier').toBe(false);
  await expect(page.locator('[data-scene-gl]')).toHaveCount(0);
  await expect(page.locator('[data-scene-fallback]')).toBeVisible();
  await expect(page.locator('.scene-canvas__note')).toHaveText('3D off');
  // Remembered for the next visit, and `auto` forgets it.
  await page.goto('/?quality=auto');
  await ready(page);
});

test('no WebGL2: falls back without errors', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(() => {
    const orig = HTMLCanvasElement.prototype.getContext;
    // reason: the overloads make a typed wrapper impractical in a test shim.
    HTMLCanvasElement.prototype.getContext = function (
      this: HTMLCanvasElement,
      type: string,
      ...rest: unknown[]
    ) {
      if (type === 'webgl2' || type === 'webgl') return null;
      return (orig as (...a: unknown[]) => unknown).call(this, type, ...rest);
    } as typeof orig;
  });
  const scripts = watchScripts(page);
  await page.goto('/');
  await expect(root(page)).toHaveAttribute('data-scene-state', 'fallback');
  await expect(page.locator('[data-scene-gl]')).toHaveCount(0);
  await expect(page.locator('h1')).toBeVisible();
  expect(await scripts.hasEngine()).toBe(false);
  expect(errors).toEqual([]);
});

test('context loss shows the fallback; restore brings the scene back', async ({ page }) => {
  await page.goto('/');
  await ready(page);
  await page.evaluate(() => {
    const gl = (document.querySelector('[data-scene-gl]') as HTMLCanvasElement).getContext(
      'webgl2',
    )!;
    (window as unknown as { __lose: WEBGL_lose_context }).__lose =
      gl.getExtension('WEBGL_lose_context')!;
    (window as unknown as { __lose: WEBGL_lose_context }).__lose.loseContext();
  });
  await expect(root(page)).toHaveAttribute('data-scene-state', 'lost');
  await expect(page.locator('[data-scene-fallback]')).toBeVisible();
  await expect(page.locator('.scene-canvas__note')).toBeVisible();
  await page.evaluate(() =>
    (window as unknown as { __lose: WEBGL_lose_context }).__lose.restoreContext(),
  );
  await ready(page);
});

test('hovering a 3D object shows the HUD tooltip; clicking it navigates', async ({
  page,
  hasTouch,
}) => {
  // Touch has no hover (interaction.ts ignores touch pointers); phones reach every scene object
  // through the SceneA11yMirror list and the page's own links instead.
  test.skip(hasTouch, 'hover is pointer-only; the touch path is the a11y mirror');
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/');
  await ready(page);
  const tooltip = page.locator('[data-scene-tooltip]');
  /** Sweep the lower half until a prop is under the pointer (tooltip shown); null if none. */
  const findProp = async () => {
    for (let y = 380; y <= 760; y += 30) {
      for (let x = 20; x <= 1260; x += 30) {
        await page.mouse.move(x, y);
        await page.waitForTimeout(25);
        if (await tooltip.isVisible()) return { x, y };
      }
    }
    return null;
  };
  const hit = await findProp();
  expect(hit, 'no scene object found under the pointer').not.toBeNull();
  // The HUD tooltip stays fully inside the viewport.
  const tip = (await tooltip.boundingBox())!;
  expect(tip.x).toBeGreaterThanOrEqual(0);
  expect(tip.x + tip.width).toBeLessThanOrEqual(1280);
  expect(tip.y).toBeGreaterThanOrEqual(0);
  expect(tip.y + tip.height).toBeLessThanOrEqual(800);
  await expect(page.locator('html')).toHaveClass(/has-cursor/);
  // Every prop on the hero routes somewhere (the routeless singularity is in the sky, not here).
  // Click where the hover was just confirmed. The idle camera keeps drifting (more so with the
  // mouse-look easing toward the pointer), so on a loaded machine a prop can slide off the point
  // first: then find it again and retry, as a visitor would.
  const left = (u: URL) => u.pathname !== '/';
  let at = hit;
  for (let attempt = 0; attempt < 3 && at && !left(new URL(page.url())); attempt++) {
    await page.mouse.click(at.x, at.y);
    await page.waitForURL(left, { timeout: 4000 }).catch(() => {});
    if (!left(new URL(page.url()))) at = await findProp();
  }
  await page.waitForURL(left, { timeout: 15_000 });
  await expect(page.locator('h1')).toBeVisible();
});

test.describe('boot loader on a first visit', () => {
  test('waits for the scene build: the bar climbs, never falls, and hands over a ready scene', async ({
    browser,
  }) => {
    // Fresh context, no fixture: a genuine first visit (full loader), scene on.
    const context = await browser.newContext();
    const page = await context.newPage();
    const samples: number[] = [];
    await page.goto('/');
    const pct = page.locator('[data-loader-pct]');
    while ((await page.locator('[data-loader]').count()) > 0 && samples.length < 40) {
      const v = parseInt((await pct.textContent({ timeout: 200 }).catch(() => '')) ?? '', 10);
      if (Number.isFinite(v)) samples.push(v);
      await page.waitForTimeout(150);
    }
    expect(samples.length).toBeGreaterThan(1);
    expect([...samples].sort((a, b) => a - b)).toEqual(samples);
    await page.locator('[data-loader]').waitFor({ state: 'detached', timeout: 30_000 });
    await expect(page.locator('[data-scene-root]')).toHaveAttribute('data-scene-state', 'ready', {
      timeout: 45_000,
    });
    test.info().annotations.push({ type: 'boot %', description: samples.join(' → ') });
    await context.close();
  });
});
