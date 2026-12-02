import { expect, test } from './fixtures';

/**
 * Engine proof on /lab/scene: the harness mounts and disposes the scene ten times on the same
 * canvas. Every cycle must have rendered (draw calls > 0) and leave zero GPU geometries/textures.
 */
test('mount/dispose ×10 renders each time and leaks nothing', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/lab/scene');
  const log = page.locator('[data-harness-log]');
  await expect(log).toContainText('ready tier=', { timeout: 15_000 });

  await page.locator('[data-harness-action="cycle"]').click();
  await expect(log).toContainText('cycle ×10 end', { timeout: 30_000 });

  const text = (await log.textContent()) ?? '';
  const rows = [...text.matchAll(/#\d+ live=(\d+)g\/(\d+)t\/(\d+)p calls=(\d+)/g)];
  const leaks = [...text.matchAll(/disposed leaked=(\d+)g\/(\d+)t/g)];
  expect(rows).toHaveLength(10);
  for (const r of rows) expect(Number(r[4])).toBeGreaterThan(0); // it really drew
  expect(leaks.length).toBeGreaterThanOrEqual(10);
  for (const l of leaks) expect([l[1], l[2]]).toEqual(['0', '0']);
  // Same live counts on every mount: nothing accumulates across cycles.
  expect(new Set(rows.map((r) => `${r[1]}/${r[2]}/${r[3]}`)).size).toBe(1);
  test
    .info()
    .annotations.push({ type: 'cycle', description: text.split('\n').reverse().join(' | ') });
  expect(errors).toEqual([]);
});

test('setWaypoint flies over --dur-cinematic', async ({ page }) => {
  await page.goto('/lab/scene');
  const log = page.locator('[data-harness-log]');
  await expect(log).toContainText('ready tier=', { timeout: 15_000 });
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
    await expect(log).toContainText('ready tier=', { timeout: 15_000 });
    await page.locator('[data-harness-waypoint="skills"]').click();
    await expect(log).toContainText('arrived skills in', { timeout: 5000 });
    const ms = Number(/arrived skills in (\d+)ms/.exec((await log.textContent()) ?? '')?.[1]);
    expect(ms).toBeLessThan(100);
  });
});
