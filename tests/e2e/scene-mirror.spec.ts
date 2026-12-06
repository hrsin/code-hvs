import { expect, test, tabSkipsLinks, TAB_SKIPS_LINKS } from './fixtures';

/**
 * SceneA11yMirror (Brief §7.4): every interactive scene object is reachable by keyboard and has
 * meaningful screen-reader text, with the 3D scene off (fixture default) as well as on.
 */
test('Tab reaches every scene object link; the list shows on focus and hides again', async ({
  page,
  browserName,
}) => {
  test.skip(tabSkipsLinks(browserName), TAB_SKIPS_LINKS);
  await page.goto('/');
  const mirror = page.getByRole('navigation', { name: 'Scene objects' });
  const items = mirror.locator('[data-scene-object]');
  const n = await items.count();
  expect(n).toBeGreaterThanOrEqual(9); // 7 fixed props + billboards + singularity
  // Hidden until focused (but still in the accessibility tree).
  expect((await mirror.boundingBox())!.width).toBeLessThanOrEqual(1);
  const reached = new Set<string>();
  await page.locator('main').focus();
  for (let i = 0; i < 80 && reached.size < n; i++) {
    await page.keyboard.press('Tab');
    const id = await page.evaluate(
      () => (document.activeElement as HTMLElement | null)?.dataset.sceneObject ?? null,
    );
    if (id) {
      reached.add(id);
      expect((await mirror.boundingBox())!.width).toBeGreaterThan(100); // visible while focused
    }
  }
  expect(reached.size).toBe(n);
  await page.keyboard.press('Tab'); // past the last item, into the footer
  await expect.poll(async () => (await mirror.boundingBox())!.width).toBeLessThanOrEqual(1);
});

test('names are meaningful and links route like the scene does', async ({ page }) => {
  await page.goto('/');
  const mirror = page.getByRole('navigation', { name: 'Scene objects' });
  const ws = mirror.getByRole('link', { name: 'Workstation: skills', exact: true });
  await expect(ws).toHaveAttribute('href', '/skills');
  await expect(ws).toHaveAccessibleDescription(/Opens the skills page\./);
  await expect(
    mirror.getByRole('link', { name: 'Best Firmware · FB 2026', exact: true }),
  ).toHaveAttribute('href', '/experience#achievements');
  // Keyboard activation navigates.
  await ws.focus();
  await page.keyboard.press('Enter');
  await page.waitForURL('**/skills');
  await expect(page.locator('h1')).toBeVisible();
});
