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

test('a page view carries the width of the screen, not of the window', async ({ page }) => {
  const events = await collect(page);
  await page.addInitScript(() =>
    Object.defineProperty(window.screen, 'width', { value: 2560, configurable: true }),
  );
  await page.goto('/');
  await expect.poll(() => events.find((e) => e.t === 'view')?.screen).toBe(2560);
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

test('the 404 page reports a missing page with its view, in one batch (ADR-121)', async ({
  page,
}) => {
  const batches: Event[][] = [];
  await page.route('**/api/collect', async (route) => {
    const body = route.request().postData();
    if (body) batches.push((JSON.parse(body) as { events: Event[] }).events);
    await route.fulfill({ status: 204 });
  });
  await page.goto('/no-such-page');
  await expect.poll(() => batches.length).toBeGreaterThan(0);
  // The collector keeps the view of an unknown address only when this report comes with it.
  const view = batches[0]!.find((e) => e.t === 'view');
  expect(view).toMatchObject({ path: '/no-such-page' });
  expect(batches[0]).toContainEqual({ t: 'error', view: view!.view, kind: 'notfound' });
});

test('the contact links on / and the classic footer lead to /privacy', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#contact a[href="/privacy"]', { hasText: 'Privacy' })).toHaveCount(1);
  await page.goto('/no-such-page');
  await expect(
    page.getByRole('contentinfo').getByRole('link', { name: 'Privacy' }),
  ).toHaveAttribute('href', '/privacy');
});

test('/privacy shows the choice and switches it, also after a page swap', async ({
  page,
  browserName,
  isMobile,
}) => {
  test.skip(
    browserName === 'webkit' && process.platform === 'win32' && !isMobile,
    "Playwright's Windows WebKit crashes in the view transition of this page swap (ADR-089)",
  );
  await collect(page);
  await page.goto('/no-such-page');
  await bar(page).getByRole('button', { name: 'Decline' }).click();
  await page.evaluate(() => ((window as { stay?: boolean }).stay = true));
  await page.getByRole('contentinfo').getByRole('link', { name: 'Privacy' }).click();
  await expect(page).toHaveURL(/\/privacy$/);
  expect(await page.evaluate(() => (window as { stay?: boolean }).stay)).toBe(true); // swapped
  const state = page.locator('[data-privacy-state]');
  await expect(state).toHaveText('Not counting return visits');
  await page.getByRole('button', { name: 'Count my return visits' }).click();
  await expect(state).toHaveText('Counting return visits');
  expect(await page.evaluate(() => localStorage.getItem('hvs-visitor'))).toBeTruthy();
  await page.getByRole('button', { name: 'Stop counting return visits' }).click();
  await expect(state).toHaveText('Not counting return visits');
  expect(await page.evaluate(() => localStorage.getItem('hvs-visitor'))).toBeNull();
  await page.reload();
  await expect(state).toHaveText('Not counting return visits');
  await expect(bar(page)).toBeHidden();
});
