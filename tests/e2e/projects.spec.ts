/** The projects page: the wall of screens, its fields, the grid, and the way into a project and back. */
import { expect, test, type Page } from './fixtures';

const now = (page: Page) => page.locator('.wall__now h2');
const wallBox = async (page: Page) => (await page.locator('.wall__screens').boundingBox())!;

test('the wall moves by button, key, drag and click', async ({ page }) => {
  await page.goto('/projects');
  await expect(now(page)).toHaveText('6-Layer ECU');
  await page.getByRole('button', { name: 'Next project' }).click();
  await expect(now(page)).toHaveText('Perception');
  await page.keyboard.press('ArrowLeft');
  await expect(now(page)).toHaveText('6-Layer ECU');
  await page.getByRole('button', { name: 'Previous project' }).click();
  await expect(now(page)).toHaveText('Orion Website'); // it goes round
  await page.getByRole('button', { name: 'Next project' }).click();
  await expect(now(page)).toHaveText('6-Layer ECU');

  await page.waitForTimeout(900); // at rest
  const box = await wallBox(page);
  const y = box.y + box.height * 0.4;
  await page.mouse.move(box.x + box.width * 0.6, y);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.3, y, { steps: 6 });
  await page.mouse.up();
  await expect(now(page)).not.toHaveText('6-Layer ECU');
  await page.waitForTimeout(900);
  const name = await now(page).textContent();
  await page.mouse.click(box.x + box.width / 2, y);
  await expect(page).toHaveURL(/\/projects\/.+/);
  await page.keyboard.press('Escape');
  await expect(now(page)).toHaveText(name!); // as it was left
});

test('at a few frames a second the wall still comes to rest in time to be clicked', async ({
  page,
}) => {
  await page.addInitScript(() => {
    window.requestAnimationFrame = (f) => window.setTimeout(() => f(performance.now()), 400);
    window.cancelAnimationFrame = (id) => window.clearTimeout(id);
  });
  await page.goto('/projects');
  await expect(now(page)).toHaveText('6-Layer ECU');
  await page.waitForTimeout(900);
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(1200);
  expect(await now(page).textContent()).toBe('Lap Analysis');
  const box = await wallBox(page);
  await page.mouse.click(box.x + box.width / 2, box.y + box.height * 0.4);
  await expect(page).toHaveURL(/\/projects\/lap-analysis-toolchain$/);
});

test('the wheel moves along the wall, then gives the page back', async ({ page, isMobile }) => {
  test.skip(isMobile, 'no wheel');
  await page.goto('/projects');
  const box = await wallBox(page);
  await page.mouse.move(box.x + box.width / 2, box.y + box.height * 0.4);
  const top = () => page.locator('.about').evaluate((el) => el.scrollTop);
  for (const name of ['Perception', 'Lap Analysis', 'Verse', 'Orion Website']) {
    await page.mouse.wheel(0, 240);
    await expect(now(page)).toHaveText(name);
    await page.waitForTimeout(400);
  }
  expect(await top()).toBe(0);
  await page.mouse.wheel(0, 240);
  await expect.poll(top).toBeGreaterThan(50);
});

test('a field narrows the wall and the grid, and is kept', async ({ page }) => {
  await page.goto('/projects');
  await page.getByRole('radio', { name: 'Web 2' }).check();
  await expect(now(page)).toHaveText('Verse');
  await expect(page.getByRole('button', { name: 'Previous project' })).toBeDisabled();
  await page.getByRole('button', { name: 'Next project' }).click();
  await expect(now(page)).toHaveText('Orion Website');
  await expect(page.getByRole('button', { name: 'Next project' })).toBeDisabled();

  await page.getByRole('radio', { name: 'Grid' }).check();
  await expect(page.locator('.work')).toHaveCount(2);
  await page.locator('.work', { hasText: 'Verse' }).click();
  const project = page.getByRole('dialog', { name: /Verse/ });
  await expect(project.getByText('4 of 5')).toBeVisible();
  await project.getByRole('link', { name: 'All projects' }).click();
  await expect(page).toHaveURL(/\/projects$/);
  await expect(page.locator('.work')).toHaveCount(2);
});

for (const width of [1440, 390])
  test(`a project opened by its address does not scroll sideways at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/projects/six-layer-ecu');
    const project = page.getByRole('dialog');
    await expect(project.locator('canvas').first()).toBeVisible();
    await expect.poll(() => project.evaluate((el) => el.scrollWidth - el.clientWidth)).toBe(0);
    const picture = (await project.locator('canvas').first().boundingBox())!;
    expect(picture.width / picture.height).toBeCloseTo(8 / 5, 1);
  });

test('a project opened by its address leads to all of them, then to the city', async ({ page }) => {
  await page.goto('/projects/lap-analysis-toolchain');
  await page.getByRole('dialog').getByRole('link', { name: 'All projects' }).click();
  await expect(page).toHaveURL(/\/projects$/);
  await expect(now(page)).toHaveText('Lap Analysis');
  await page.getByRole('button', { name: 'Back to the city' }).click();
  await expect(page).toHaveURL(/\/$/);
});

test('every project can be reached by name from the keyboard', async ({ page }) => {
  await page.goto('/projects');
  const link = page.locator('.wall__names a', { hasText: 'Automated Lap-Analysis' });
  await link.focus();
  await expect(now(page)).toHaveText('Lap Analysis');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/lap-analysis-toolchain$/);
});

test('a project reached by name before the page has settled still comes round', async ({
  page,
}) => {
  // The first frame it can be reached in: a hidden page (it waits a moment for the site's time of day) holds no focus.
  await page.addInitScript(() => {
    const reach = () => {
      const link = document.querySelector<HTMLElement>(
        '.wall__names a[href$="/lap-analysis-toolchain"]',
      );
      const hidden = document.documentElement?.hasAttribute('data-theme-wait');
      if (link && !hidden) link.focus();
      if (!link || document.activeElement !== link) requestAnimationFrame(reach);
    };
    reach();
  });
  await page.goto('/projects');
  await expect(now(page)).toHaveText('Lap Analysis');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/lap-analysis-toolchain$/);
});

test("the wall and a project's page use the city's signs", async ({ page }) => {
  await page.goto('/projects');
  const wall = page.locator('.wall');
  await expect(wall.getByRole('link', { name: 'Open project' })).toHaveClass(/sign-action/);
  await expect(wall.getByRole('button', { name: 'Next project' })).toHaveClass(/sign-action/);
  await page.goto('/projects/six-layer-ecu');
  const project = page.getByRole('dialog');
  await expect(project.locator('h1')).toHaveCSS('font-family', /Federo/);
  await expect(project.getByRole('button', { name: 'Back', exact: true })).toHaveClass(
    /sign-action/,
  );
  await expect(project.locator('.sign')).not.toHaveCount(0); // the results
  await expect(project.locator('dd').first()).toHaveCSS('font-family', /IBM Plex Sans/); // what is read, not shown
});

test("on a small phone the fields keep clear of the menu's tab", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto('/projects');
  await expect(page.locator('.works__controls label')).toHaveCount(7); // five fields, two views
  const tab = (await page.locator('.metro__toggle').boundingBox())!;
  for (const field of await page.locator('.works__controls label').all()) {
    const box = (await field.boundingBox())!;
    expect(box.x + box.width).toBeLessThanOrEqual(tab.x);
  }
});

test('going on from project to project keeps the place of a keyboard', async ({
  page,
  isMobile,
}) => {
  await page.goto('/projects/six-layer-ecu');
  const project = page.getByRole('dialog');
  const next = project
    .getByRole('button', { name: /^Next: / })
    .filter({ visible: true })
    .first();
  await next.focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/driverless-perception$/);
  await expect(next).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/lap-analysis-toolchain$/);
  if (isMobile) return;
  // the large one at the end of the story leads to the start of the next
  await project.getByRole('button', { name: 'Next project' }).focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/verse-job-tracker$/);
  await expect(project.locator('h1')).toBeFocused();
});
