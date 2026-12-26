/**
 * The 3D city's loading times (ADR-120), as the browser sends them. `/api/collect` is
 * intercepted, so nothing reaches a database. The city is drawn in software here: these check
 * what is sent and when, never how long it took.
 */
import { beenHere, CITY_TEST, expect, test, type Page } from './fixtures';

test.skip(({ browserName }) => browserName !== 'chromium', 'one software renderer is enough');

type Event = Record<string, unknown> & { t: string };

async function collect(page: Page): Promise<Event[]> {
  const events: Event[] = [];
  await page.route('**/api/collect', async (route) => {
    const body = route.request().postData();
    if (body) events.push(...(JSON.parse(body) as { events: Event[] }).events);
    await route.fulfill({ status: 204 });
  });
  return events;
}
const city = (events: Event[]) => events.filter((e) => e.t === 'city');
/** What the browser does when the tab goes to the background, and comes back. */
const away = (page: Page) =>
  page.evaluate(() => {
    for (const value of ['hidden', 'visible']) {
      Object.defineProperty(document, 'visibilityState', { value, configurable: true });
      document.dispatchEvent(new Event('visibilitychange'));
    }
  });

test.describe('with the city', () => {
  test.use({ sceneQuality: 'auto', viewport: { width: 900, height: 600 } });
  test.beforeEach(() => test.setTimeout(CITY_TEST));

  test('a load sends one timing, whose stages add up to its total', async ({ page }) => {
    const events = await collect(page);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/?quality=phone');
    await away(page);
    await expect.poll(() => city(events).length).toBe(1);
    const [e] = city(events) as unknown as [
      { view: string; total: number; stages: Record<string, number>; left?: true },
    ];
    expect(e.view).toBe(events.find((x) => x.t === 'view')!.view);
    expect(e.left).toBeUndefined();
    expect(Object.keys(e.stages).sort()).toEqual(
      ['app', 'build', 'draw', 'engine', 'files', 'paint', 'shaders', 'sky'].sort(),
    );
    const sum = Object.values(e.stages).reduce((a, b) => a + b, 0);
    expect(Math.abs(sum - e.total)).toBeLessThanOrEqual(10); // each is rounded
    await away(page);
    await page.evaluate(() => dispatchEvent(new PageTransitionEvent('pagehide')));
    await expect.poll(() => events.some((x) => x.t === 'leave')).toBe(true);
    expect(city(events)).toHaveLength(1);
  });

  test('left in front, the frame rate comes with it', async ({ page }) => {
    const events = await collect(page);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/?quality=phone');
    await expect.poll(() => city(events).length, { timeout: 120_000 }).toBe(1);
    expect(city(events)[0]!.fps).toBeGreaterThanOrEqual(1);
  });

  test('Do Not Track: the city loads and nothing is sent', async ({ page }) => {
    const events = await collect(page);
    await page.addInitScript(() => Object.defineProperty(navigator, 'doNotTrack', { value: '1' }));
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/?quality=phone');
    await away(page);
    await page.waitForTimeout(500);
    expect(events).toEqual([]);
  });
});

test.describe('while it is still being built', () => {
  /** The page with an engine that never arrives. */
  async function waiting(page: Page): Promise<Event[]> {
    const events = await collect(page);
    await beenHere(page);
    const asked = page.waitForRequest(/\/Engine\.[^/]*\.js/);
    await page.route(/\/Engine\.[^/]*\.js/, () => {});
    await page.goto('/?quality=phone', { waitUntil: 'domcontentloaded' });
    await asked;
    return events;
  }

  test('a visitor who leaves counts as left, not as a load', async ({ context }) => {
    const page = await context.newPage(); // the fixture's own waits for the city in goto
    const events = await waiting(page);
    await page.evaluate(() => dispatchEvent(new PageTransitionEvent('pagehide')));
    await expect.poll(() => events.some((e) => e.t === 'leave')).toBe(true);
    expect(city(events)).toEqual([expect.objectContaining({ left: true })]);
    expect(city(events)[0]).not.toHaveProperty('total');
  });

  test('a page that was hidden sends neither', async ({ context }) => {
    const page = await context.newPage();
    const events = await waiting(page);
    await away(page);
    await page.evaluate(() => dispatchEvent(new PageTransitionEvent('pagehide')));
    await expect.poll(() => events.some((e) => e.t === 'leave')).toBe(true);
    expect(city(events)).toEqual([]);
  });
});

test('without 3D nothing is said of the city', async ({ page }) => {
  const events = await collect(page);
  await page.goto('/');
  await page.evaluate(() => dispatchEvent(new PageTransitionEvent('pagehide')));
  await expect.poll(() => events.some((e) => e.t === 'leave')).toBe(true);
  expect(city(events)).toEqual([]);
});
