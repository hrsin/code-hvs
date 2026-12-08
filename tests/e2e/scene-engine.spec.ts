import { expect, test } from './fixtures';
import { dropsSecureCookies, NO_SECURE_COOKIES_ON_HTTP } from './lab';

// The lab session cookie is Secure; see tests/e2e/lab.ts.
test.skip(dropsSecureCookies, NO_SECURE_COOKIES_ON_HTTP);

test.use({ sceneQuality: 'auto' });

test.use({ labSession: true }); // /lab/scene is behind the gate
// The full world renders in software WebGL in CI/headless (SwiftShader): give every test 3×.
test.beforeEach(() => test.slow());

/**
 * Engine proof on /lab/scene: the harness mounts and disposes the scene ten times on the same
 * canvas. Every cycle must have rendered (draw calls > 0) and leave zero GPU geometries/textures.
 */
test('mount/dispose ×10 renders each time and leaks nothing', async ({ page }) => {
  // Ten full-world builds + shader compiles in software WebGL, next to 7 other workers: ~60 s
  // alone, so allow 3 minutes rather than the slow() default of 90 s. A CI runner without a GPU
  // needs ~20 s per cycle (phase 11), so CI gets 6.
  const cycleBudget = process.env.CI ? 330_000 : 150_000;
  test.setTimeout(cycleBudget + 30_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/lab/scene');
  const log = page.locator('[data-harness-log]');
  await expect(log).toContainText('ready tier=', { timeout: 45_000 });

  await page.locator('[data-harness-action="cycle"]').click();
  await expect(log).toContainText('cycle ×10 end', { timeout: cycleBudget });

  const text = (await log.textContent()) ?? '';
  const rows = [...text.matchAll(/#\d+ live=(\d+)g\/(\d+)t\/(\d+)p calls=(\d+)/g)];
  const leaks = [...text.matchAll(/disposed leaked=(\d+)g\/(\d+)t/g)];
  expect(rows).toHaveLength(10);
  for (const r of rows) expect(Number(r[4])).toBeGreaterThan(0); // it really drew
  expect(leaks.length).toBeGreaterThanOrEqual(10);
  for (const l of leaks) expect([l[1], l[2]]).toEqual(['0', '0']);
  // Nothing accumulates across cycles: every remount matches the second one, and none exceeds the
  // first (on the Pixel 7 profile's low tier the first mount was seen 3 geometries higher, 52 vs 49:
  // fewer, never more).
  const counts = [...rows] // the log lists the newest mount first
    .sort((a, b) => Number(/#(\d+)/.exec(a[0])![1]) - Number(/#(\d+)/.exec(b[0])![1]))
    .map((r) => [Number(r[1]), Number(r[2]), Number(r[3])]);
  expect(new Set(counts.slice(1).map(String)).size).toBe(1);
  for (const c of counts) c.forEach((n, i) => expect(n).toBeLessThanOrEqual(counts[0]![i]!));
  test
    .info()
    .annotations.push({ type: 'cycle', description: text.split('\n').reverse().join(' | ') });
  expect(errors).toEqual([]);
});

test('setWaypoint flies over --dur-cinematic', async ({ page }) => {
  await page.goto('/lab/scene');
  const log = page.locator('[data-harness-log]');
  await expect(log).toContainText('ready tier=', { timeout: 45_000 });
  await page.locator('[data-harness-waypoint="projects"]').click();
  await expect(log).toContainText('arrived projects in', { timeout: 5000 });
  const ms = Number(/arrived projects in (\d+)ms/.exec((await log.textContent()) ?? '')?.[1]);
  expect(ms).toBeGreaterThan(700);
  expect(ms).toBeLessThan(2000);
  await page.screenshot({ path: test.info().outputPath('projects-waypoint.png') });
});

test.describe('reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });
  test('setWaypoint is an instant cut', async ({ page }) => {
    await page.goto('/lab/scene');
    const log = page.locator('[data-harness-log]');
    await expect(log).toContainText('ready tier=', { timeout: 45_000 });
    await page.locator('[data-harness-waypoint="skills"]').click();
    await expect(log).toContainText('arrived skills in', { timeout: 5000 });
    const ms = Number(/arrived skills in (\d+)ms/.exec((await log.textContent()) ?? '')?.[1]);
    expect(ms).toBeLessThan(100);
  });
});

test('progress is monotonic and reaches 1 before ready; nothing third-party is fetched', async ({
  page,
}) => {
  // Phase 06 props are procedural (no asset downloads); progress now tracks world build and
  // shader compilation. Held-asset progress is covered by the loader unit tests.
  const requests: string[] = [];
  page.on('request', (r) => requests.push(r.url()));
  await page.goto('/lab/scene');
  const log = page.locator('[data-harness-log]');
  await expect(log).toContainText('ready tier=', { timeout: 45_000 });
  // The log is newest-first; reverse it into event order.
  const lines = ((await log.textContent()) ?? '').split('\n').reverse();
  const progress = lines
    .map((l) => /^progress ([\d.]+)/.exec(l)?.[1])
    .filter(Boolean)
    .map(Number);
  expect(progress.length).toBeGreaterThan(0);
  expect(progress.at(-1)).toBe(1);
  expect([...progress].sort((a, b) => a - b)).toEqual(progress);
  const readyAt = lines.findIndex((l) => l.startsWith('ready'));
  const fullAt = lines.findIndex((l) => l === 'progress 1.000');
  expect(fullAt).toBeLessThan(readyAt);
  // Everything is self-hosted: no third-party origin was contacted.
  const origin = new URL(page.url()).origin;
  expect(requests.filter((u) => !u.startsWith(origin) && !u.startsWith('data:'))).toEqual([]);
});

test('scene props are hoverable and clickable; events are logged', async ({ page }) => {
  await page.goto('/lab/scene');
  const log = page.locator('[data-harness-log]');
  await expect(log).toContainText('ready tier=', { timeout: 45_000 });
  const canvas = page.locator('[data-harness-canvas]');
  await canvas.evaluate((el) => el.scrollIntoView({ block: 'center' }));
  await page.waitForTimeout(300);
  const box = (await canvas.boundingBox())!;
  // Sweep across the lower half of the canvas until a registered prop reports hover.
  let hit: { x: number; y: number } | null = null;
  for (let fy = 0.45; fy <= 0.85 && !hit; fy += 0.05) {
    for (let fx = 0.05; fx <= 0.95; fx += 0.03) {
      const p = { x: box.x + box.width * fx, y: box.y + box.height * fy };
      await page.mouse.move(p.x, p.y);
      await page.waitForTimeout(40); // let a frame raycast
      if (/hover [a-z][\w-]* @/.test((await log.textContent()) ?? '')) {
        hit = p;
        break;
      }
    }
  }
  expect(hit, 'no prop hovered').not.toBeNull();
  await page.mouse.click(hit!.x, hit!.y);
  await expect(log).toContainText(/click [a-z][\w-]* → /);
  await page.mouse.move(box.x + 4, box.y + 4); // empty sky
  await expect(log).toContainText('hover —');
});

for (const tier of ['high', 'medium', 'low'] as const) {
  test(`post-processing renders on ${tier} without errors (stats logged)`, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    await page.goto(`/lab/scene?quality=${tier}`);
    const log = page.locator('[data-harness-log]');
    await expect(log).toContainText(`ready tier=${tier}`, { timeout: 45_000 });
    await page.waitForTimeout(2500);
    await page.locator('[data-harness-action="stats"]').click();
    await expect(log).toContainText('"fps"');
    const stats = JSON.parse(/\{"fps".*\}/.exec((await log.textContent()) ?? '')![0]);
    test.info().annotations.push({ type: 'stats', description: JSON.stringify(stats) });
    expect(stats.tier).toBe(tier);
    expect(stats.calls).toBeGreaterThan(0);
    await page
      .locator('[data-harness-canvas]')
      .screenshot({ path: test.info().outputPath(`postfx-${tier}.png`) });
    expect(errors).toEqual([]);
  });
}
