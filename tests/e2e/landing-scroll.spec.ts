/**
 * Landing scroll ↔ camera (phase 07 T2). `<html data-waypoint>` names the waypoint the scroll
 * position asks for; every test fails on a console or page error.
 */
import { expect, test, type Page } from './fixtures';
import { scrollAsUser } from './helpers/input';

const PATH = ['hero', 'projects', 'experience', 'skills', 'contact'];

function errors(page: Page): string[] {
  const out: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') out.push(m.text());
  });
  page.on('pageerror', (e) => out.push(String(e)));
  return out;
}

const waypoint = (page: Page) => page.locator('html').getAttribute('data-waypoint');

/** Scroll so the section's centre sits on the viewport's centre (or as far as the page allows). */
async function centreOn(page: Page, id: string) {
  await page.evaluate((sel) => {
    const el = document.getElementById(sel)!;
    const r = el.getBoundingClientRect();
    window.scrollTo(0, window.scrollY + r.top + r.height / 2 - innerHeight / 2);
  }, id);
}

async function walk(page: Page, order: readonly string[]) {
  for (const name of order) {
    await centreOn(page, name);
    await expect.poll(() => waypoint(page)).toBe(name);
  }
}

test.describe('with the scene', () => {
  test.use({ sceneQuality: 'auto' });
  test.beforeEach(() => test.slow());

  test('scrolling down then back up passes every waypoint both ways', async ({ page }) => {
    const errs = errors(page);
    await page.goto('/');
    await expect(page.locator('[data-scene-root]')).toHaveAttribute('data-scene-state', 'ready', {
      timeout: 45_000,
    });
    expect(await waypoint(page)).toBe('hero');
    await walk(page, PATH);
    await walk(page, [...PATH].reverse());
    expect(errs).toEqual([]);
  });

  // Phase 07 T8 journey: the whole page, then into the projects index with the camera there.
  test('scroll to the bottom, click "All projects", land on /projects at its waypoint', async ({
    page,
  }) => {
    const errs = errors(page);
    await page.goto('/');
    await expect(page.locator('[data-scene-root]')).toHaveAttribute('data-scene-state', 'ready', {
      timeout: 45_000,
    });
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await expect.poll(() => waypoint(page)).toBe('contact');
    await page.locator('#projects').getByRole('link', { name: 'All projects →' }).click();
    await page.waitForURL('**/projects');
    await expect(page.locator('h1')).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('data-waypoint', 'projects');
    expect(errs).toEqual([]);
  });

  test('leaving / mid-scroll kills the binding without errors', async ({ page }) => {
    const errs = errors(page);
    await page.goto('/');
    await page.mouse.move(400, 300);
    await scrollAsUser(page, 2500); // smooth scroll still running when the click lands
    // The nav hides on scroll down, so follow the section's own link (a DOM click: mid-scroll the
    // link may still be moving under the pointer).
    await page.evaluate(() =>
      document.querySelector<HTMLAnchorElement>('#projects a[href="/projects"]')!.click(),
    );
    await page.waitForURL('**/projects');
    await expect.poll(() => waypoint(page)).toBe('projects');
    // A stale landing trigger would rewrite the waypoint when this page scrolls.
    await scrollAsUser(page, 1500);
    await page.waitForTimeout(800);
    expect(await waypoint(page)).toBe('projects');
    // And it comes back on return.
    await page.goBack();
    await page.waitForURL((u) => u.pathname === '/');
    await expect.poll(() => waypoint(page)).not.toBeNull();
    expect(errs).toEqual([]);
  });
});

test.describe('reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });

  test('cuts per section with an observer, both ways', async ({ page }) => {
    const errs = errors(page);
    await page.goto('/');
    await walk(page, PATH);
    await walk(page, [...PATH].reverse());
    expect(errs).toEqual([]);
  });
});

test('scene off: the waypoint still follows the sections', async ({ page }) => {
  await page.goto('/');
  await walk(page, PATH);
});
