/**
 * The gates a first visit begins with (ADR-138, ADR-146). Without the 3D city, as they never wait for it: what opens them
 * is the picture of the first view, which these tests hold back.
 */
import { expect, heading, test as base, type Page } from './fixtures';

/** A first visit, which the fixture's own page is not. `slow`: the gates' own time passes so many times slower. */
const test = base.extend<{ slow: number; held: boolean; visitor: Page }>({
  slow: [8, { option: true }], // they would be gone before a test has looked and pressed a key
  held: [true, { option: true }],
  visitor: async ({ context, slow, held }, use) => {
    const page = await context.newPage();
    await page.addInitScript((slow) => {
      localStorage.setItem('hvs:quality', 'off');
      const real = window.requestAnimationFrame.bind(window);
      window.requestAnimationFrame = (f) => real((t) => f(t / slow));
    }, slow);
    if (held) await page.route('**/stills/hero-*', () => {});
    await use(page);
  },
});

const state = (page: Page) => page.locator('html');
const gates = (page: Page) => page.locator('#gates');
const visit = (page: Page, path = '/') => page.goto(path, { waitUntil: 'domcontentloaded' });
/** The app has taken them over, and would hear a key. */
const shut = (page: Page) => expect(state(page)).toHaveAttribute('data-opening', '');
/** They began to open at once, and a moment later they have gone: the page has taken over. */
const opened = async (page: Page) => {
  await expect(state(page)).not.toHaveAttribute('data-opening', { timeout: 1000 });
  await expect(page.locator('#gates, .opening')).toHaveCount(0, { timeout: 3000 }); // 0.5 s
};
const none = async (page: Page, why: string) => {
  await expect(page.locator('.ui'), why).toHaveClass(/is-ready/);
  await expect(page.locator('#gates:visible, .opening'), why).toHaveCount(0);
};

test('they cover the page, say so, and ask for nothing', async ({ visitor: page }) => {
  await visit(page);
  await shut(page);
  await expect(gates(page)).toBeVisible();
  await expect(page.locator('.hero__kicker')).toHaveCSS('opacity', '0'); // not through the letters
  await expect(page.getByRole('status').filter({ hasText: 'Opening the gates' })).toBeAttached();
  await expect(heading(page)).toHaveAccessibleName('Harshvardhan Singh'); // there from the start
  await expect(page.getByRole('button', { name: /skip/i })).toHaveCount(0);
});

test.describe('by themselves', () => {
  test.use({ slow: 1 });
  test('they open after 1.2 s with nothing behind them', async ({ visitor: page }) => {
    await page.addInitScript(() => {
      const times: number[] = ((window as Window & { opened?: number[] }).opened = []);
      const look = () => {
        // from when the app takes them over until they have gone
        const due = times.length
          ? !document.getElementById('gates')
          : 'opening' in (document.documentElement?.dataset ?? {});
        if (due && times.length < 2) times.push(performance.now());
      };
      new MutationObserver(look).observe(document, {
        ...{ subtree: true, childList: true, attributes: true },
        attributeFilter: ['data-opening'],
      });
    });
    await visit(page);
    const times = () => page.evaluate(() => (window as Window & { opened?: number[] }).opened!);
    await expect.poll(async () => (await times()).length).toBe(2);
    const [from, to] = await times();
    expect(to! - from!).toBeGreaterThan(1500); // they were seen: 1.2 s, and 0.6 or 0.9 to open
    expect(to! - from!).toBeLessThan(4000); // and room for a slow test machine
    await none(page, 'afterwards');
    await expect(page.locator('.hero__kicker')).toHaveCSS('opacity', '1');
  });
});

test.describe('with a picture', () => {
  test.use({ slow: 50, held: false }); // they would wait for a minute
  test('they open as soon as it is there', async ({ visitor: page }) => {
    await visit(page);
    await expect(gates(page)).toHaveCount(0, { timeout: 15_000 });
    await none(page, 'afterwards');
  });
});

for (const by of ['wheel', 'click', 'key', 'Tab'] as const)
  test(`a ${by} opens them at once`, async ({ visitor: page, isMobile }) => {
    test.skip(isMobile && by === 'wheel', 'a phone has no wheel');
    await visit(page, '/?by=them');
    await shut(page);
    if (by === 'wheel') await page.mouse.wheel(0, 100);
    if (by === 'click') await page.mouse.click(200, 200);
    if (by === 'key') await page.keyboard.press('ArrowDown');
    if (by === 'Tab') await page.keyboard.press('Tab');
    await opened(page);
    await expect(page).toHaveURL(/by=them$/); // it opened nothing behind them
  });

test('a key that opens them does nothing else, and one alone does nothing', async ({
  visitor: page,
}) => {
  await visit(page);
  await shut(page);
  await page.evaluate(() =>
    addEventListener('keydown', (e) => (document.documentElement.dataset.heard = e.key)),
  );
  await page.keyboard.press('Control'); // silences a screen reader, and is no wish to get on
  await expect(state(page)).toHaveAttribute('data-heard', 'Control');
  await shut(page);
  await page.keyboard.press('3'); // the city would go to Skills
  await opened(page);
  await expect(state(page)).toHaveAttribute('data-heard', 'Control');
  await page.keyboard.press('3'); // from now on it is the page's
  await expect(state(page)).toHaveAttribute('data-heard', '3');
});

test('a page opened meanwhile ends them for good', async ({ visitor: page }) => {
  await visit(page);
  await shut(page);
  const go = (path: string) =>
    page.evaluate((p) => {
      history.pushState(null, '', p);
      dispatchEvent(new PopStateEvent('popstate'));
    }, path);
  await go('/about');
  await expect(page.locator('#gates, .opening')).toHaveCount(0);
  await go('/');
  await none(page, 'back from a page');
});

test('they come once in 30 days, in every tab', async ({ visitor: page, context }) => {
  await visit(page);
  await shut(page);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await none(page, 'a second time');
  const tab = await context.newPage();
  await visit(tab);
  await none(tab, 'in another tab');
  await page.evaluate(() => {
    const month = 30 * 24 * 60 * 60 * 1000;
    localStorage.setItem('hvs:arrived', String(Date.now() - month - 1000));
  });
  await page.reload({ waitUntil: 'domcontentloaded' });
  await shut(page);
});

for (const [why, path, reducedMotion] of [
  ['less motion is asked for', '/', 'reduce'],
  ['a section is', '/#skills', 'no-preference'],
] as const)
  test(`they never come where ${why}`, async ({ visitor: page }) => {
    await page.emulateMedia({ reducedMotion });
    await visit(page, path);
    await none(page, why);
  });
