/** The 3D city on a computer without a graphics card. A file of its own: the browser starts differently. */
import { expect, heading, test } from './fixtures';

test.use({
  sceneQuality: 'auto',
  launchOptions: { args: ['--use-angle=swiftshader'] },
});
test.skip(({ browserName }) => browserName !== 'chromium', 'one software renderer is enough');

test('without a graphics card, the still picture shows and the engine stays away', async ({
  page,
}) => {
  const asked: string[] = [];
  page.on('request', (r) => asked.push(r.url()));
  await page.goto('/'); // no choice made: this browser draws WebGL in software
  await expect(page.locator('html')).toHaveAttribute('data-city', 'flat');
  await expect(heading(page)).toBeVisible();
  expect(asked.filter((u) => /\/Engine\./.test(u))).toEqual([]);
});
