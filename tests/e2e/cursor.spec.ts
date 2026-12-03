import { expect, test } from './fixtures';

test.use({ viewport: { width: 1280, height: 800 } });

test('custom cursor follows the pointer and grows over links', async ({ page }) => {
  await page.goto('/');
  const fine = await page.evaluate(() => matchMedia('(hover: hover) and (pointer: fine)').matches);
  test.skip(!fine, 'this browser profile has no fine pointer');
  await expect(page.locator('html')).toHaveClass(/has-cursor/);
  const root = page.locator('[data-cursor-root]');
  await page.mouse.move(300, 400);
  await expect(root).toHaveAttribute('data-visible', 'true');
  await expect(root).toHaveAttribute('data-state', 'default');
  const link = page.locator('main').getByRole('link', { name: 'View projects' });
  const box = (await link.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 4 });
  await expect(root).toHaveAttribute('data-state', 'link');
  await expect(page.locator('body')).toHaveCSS('cursor', 'none');
});

test.describe('reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });
  test('no custom cursor: the system cursor is untouched', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('html')).not.toHaveClass(/has-cursor/);
    await expect(page.locator('[data-cursor-root]')).toBeHidden();
    await expect(page.locator('body')).toHaveCSS('cursor', 'auto');
  });
});
