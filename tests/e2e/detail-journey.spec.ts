/**
 * Detail-page QA (phase 08 T8), scene on: a full journey through every detail page by in-page
 * links (nav, cards, pager, used-in links, hash links), then back / forward through it all.
 * At each stop the camera waypoint follows the route, the scene is dimmed on detail pages,
 * the transition settles, and nothing logs an error. Back to a hash stop must restore the
 * reader's place (regression: Lenis once clamped it to the previous, shorter page's limit).
 */
import { expect, test, type Page } from './fixtures';
import { scrollAsUser } from './helpers/input';

test.use({ sceneQuality: 'auto', viewport: { width: 1280, height: 800 } });

const html = (page: Page) => page.locator('html');
const scene = (page: Page) => page.locator('[data-scene-root]');

function trackErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(e.message));
  return errors;
}

interface Stop {
  path: string;
  h1: string | RegExp;
  waypoint: string;
  dim: boolean;
  hash?: string;
}

/** Arrived: URL, heading, waypoint, dimming, overlay gone, main fully shown. */
async function expectAt(page: Page, stop: Stop) {
  // Generous: under the full suite a navigation with the scene on can take several seconds.
  await expect(page).toHaveURL((u) => u.pathname === stop.path && u.hash === (stop.hash ?? ''), {
    timeout: 15_000,
  });
  await expect(page.locator('h1')).toHaveText(stop.h1, { timeout: 15_000 });
  await expect(html(page)).toHaveAttribute('data-waypoint', stop.waypoint);
  await expect(scene(page)).toHaveAttribute('data-scene-dim', String(stop.dim));
  await expect(page.locator('[data-transition-overlay]')).toBeHidden({ timeout: 15_000 });
  await expect(page.locator('main#main')).toHaveCSS('opacity', '1');
  if (stop.hash) {
    const target = page.locator(stop.hash);
    await expect(target).toBeInViewport({ timeout: 10_000 });
  }
}

const PROJECTS = [
  ['six-layer-ecu', 'Custom 6-Layer Mixed-Signal ECU'],
  ['driverless-perception', /./],
  ['lap-analysis-toolchain', /./],
  ['verse-job-tracker', /./],
  ['orion-website', /./],
] as const;

test('a journey through every detail page, then back and forward through it', async ({ page }) => {
  test.slow();
  test.setTimeout(240_000);
  const errors = trackErrors(page);
  const stops: Stop[] = [];
  const visit = async (stop: Stop) => {
    await expectAt(page, stop);
    stops.push(stop);
  };

  await page.goto('/');
  await expect(scene(page)).toHaveAttribute('data-scene-state', 'ready', { timeout: 45_000 });
  await visit({ path: '/', h1: /Harshvardhan Singh/, waypoint: 'hero', dim: false });

  await page.locator('.nav__list a', { hasText: 'Projects' }).click();
  await visit({ path: '/projects', h1: 'Projects', waypoint: 'projects', dim: true });

  await page
    .locator('a.pcard[href="/projects/six-layer-ecu"], a[href="/projects/six-layer-ecu"]')
    .first()
    .click();
  for (const [i, [slug, title]] of PROJECTS.entries()) {
    await visit({ path: `/projects/${slug}`, h1: title, waypoint: 'projects', dim: true });
    if (i < PROJECTS.length - 1) await page.locator('a[rel="next"]').click();
  }
  await expect(page.locator('a[rel="next"]')).toHaveCount(0); // the pager does not wrap

  await page.locator('.nav__list a', { hasText: 'Skills' }).click();
  await visit({ path: '/skills', h1: 'Skills', waypoint: 'skills', dim: true });

  // A "used in" link to a role: lands on the anchor after the transition.
  await page.locator('.skx__link[href="/experience#bms"]').first().click();
  await visit({
    path: '/experience',
    hash: '#bms',
    h1: 'Experience',
    waypoint: 'experience',
    dim: true,
  });
  await expect(page.locator('#bms')).toBeFocused();

  // The header hides while scrolling down (the glide to #bms); scrolling up brings it back.
  // Wait for the glide to come to rest first (native smooth scroll on touch devices can still be
  // easing in after focus moved), so the scroll up is not cancelled out by it.
  let last = -1;
  await expect
    .poll(
      async () => {
        const y = await page.evaluate(() => scrollY);
        const still = y === last;
        last = y;
        return still;
      },
      { intervals: [150] },
    )
    .toBe(true);
  await scrollAsUser(page, -300);
  const cta = page.locator('#site-header a.btn[href="/contact"]');
  await expect(cta).toBeInViewport();
  await cta.click();
  await visit({ path: '/contact', h1: 'Contact', waypoint: 'contact', dim: false });

  // Back through every stop, then forward again.
  for (const stop of stops.slice(0, -1).reverse()) {
    await page.goBack();
    await expectAt(page, stop);
  }
  for (const stop of stops.slice(1)) {
    await page.goForward();
    await expectAt(page, stop);
  }
  expect(errors).toEqual([]);
});

test('a fresh deep link to a hash, then back to where you came from', async ({ page }) => {
  test.slow();
  const errors = trackErrors(page);
  await page.goto('/projects/six-layer-ecu');
  await page.goto('/experience#achievements');
  await expectAt(page, {
    path: '/experience',
    hash: '#achievements',
    h1: 'Experience',
    waypoint: 'experience',
    dim: true,
  });
  await page.goBack();
  await expectAt(page, {
    path: '/projects/six-layer-ecu',
    h1: 'Custom 6-Layer Mixed-Signal ECU',
    waypoint: 'projects',
    dim: true,
  });
  expect(errors).toEqual([]);
});
