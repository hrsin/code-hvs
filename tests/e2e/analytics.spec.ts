/**
 * Analytics in the browser (ADR-075): the return-visit question, what is sent, and when nothing
 * is. `/api/collect` is intercepted, so nothing reaches a database.
 */
import { expect, test, type Page } from './fixtures';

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

const bar = (page: Page) => page.getByRole('region', { name: 'Analytics choice' });
/** Hidden tabs flush the queue: the way a visitor leaving sends what's waiting. */
const flush = (page: Page) =>
  page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
    Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true });
  });

test('first visit asks; Decline sticks, and no visitor ID is sent', async ({ page }) => {
  const events = await collect(page);
  await page.goto('/');
  await expect(bar(page)).toBeVisible();
  await expect(bar(page)).toContainText('Count my return visits?');
  await bar(page).getByRole('button', { name: 'Decline' }).click();
  await expect(bar(page)).toBeHidden();
  await page.reload();
  await expect(bar(page)).toBeHidden();
  await page.goto('/projects');
  await expect(bar(page)).toBeHidden();
  await flush(page);
  await expect.poll(() => events.filter((e) => e.t === 'view').length).toBeGreaterThanOrEqual(2);
  expect(events.filter((e) => e.t === 'view').every((e) => !('visitor' in e))).toBe(true);
  expect(await page.evaluate(() => localStorage.getItem('hvs-visitor'))).toBeNull();
});

test('Accept sends the visitor ID with each page view', async ({ page }) => {
  const events = await collect(page);
  await page.goto('/');
  await bar(page).getByRole('button', { name: 'Accept' }).click();
  await expect(bar(page)).toBeHidden();
  const id = await page.evaluate(() => localStorage.getItem('hvs-visitor'));
  expect(id).toBeTruthy();
  await page.goto('/about');
  await flush(page);
  await expect.poll(() => events.some((e) => e.t === 'view' && e.visitor === id)).toBe(true);
});

test('moving to a project inside the app counts both pages and the time on the first', async ({
  page,
}) => {
  const events = await collect(page);
  await page.goto('/');
  await page.evaluate(() => ((window as { stay?: boolean }).stay = true));
  const href = await page.evaluate(() => {
    const a = document.querySelector<HTMLAnchorElement>('a[href^="/projects/"]');
    a?.click();
    return a?.getAttribute('href');
  });
  expect(href).toMatch(/^\/projects\/[^/]+$/);
  await expect(page).toHaveURL(new RegExp(`${href}$`));
  expect(await page.evaluate(() => (window as { stay?: boolean }).stay)).toBe(true); // no reload
  await flush(page);
  await expect
    .poll(() => events.filter((e) => e.t === 'view').map((e) => e.path))
    .toEqual(['/', href]);
  const [home] = events.filter((e) => e.t === 'view');
  expect(events.some((e) => e.t === 'leave' && e.view === home!.view)).toBe(true);
  expect(home!.first).toBe(true);
});

for (const [name, script] of [
  ['Do Not Track', () => Object.defineProperty(navigator, 'doNotTrack', { value: '1' })],
  [
    'Global Privacy Control',
    () => Object.defineProperty(navigator, 'globalPrivacyControl', { value: true }),
  ],
] as const) {
  test(`${name}: no question and nothing sent`, async ({ page }) => {
    const events = await collect(page);
    await page.addInitScript(script);
    await page.goto('/');
    await expect(bar(page)).toBeHidden();
    await page.goto('/about');
    await flush(page);
    await page.waitForTimeout(300);
    expect(events).toEqual([]);
  });
}

test('the lab sends nothing and never asks', async ({ page }) => {
  const events = await collect(page);
  await page.goto('/lab/login');
  await expect(bar(page)).toHaveCount(0);
  await flush(page);
  await page.waitForTimeout(300);
  expect(events).toEqual([]);
});
