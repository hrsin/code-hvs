/**
 * Landing page (phase 07). Copy is checked against the resume-derived content, not hard-coded
 * guesses: the three hero stats are the `headline` metrics 1–3 (Brief §9).
 */
import { test as plain } from '@playwright/test';
import { expect, test, tabSkipsLinks, TAB_SKIPS_LINKS } from './fixtures';

const NAME = 'Harshvardhan Singh';
const STATS = [
  ['20x', 'ECU processing'],
  ['190+', 'sensor channels at 100% uptime'],
  ['Best Firmware', 'Formula Bharat 2026'],
] as const;

test.describe('hero', () => {
  test('server-rendered name, value prop, stats, CTAs and socials', async ({ page }) => {
    await page.goto('/');
    const h1 = page.locator('h1');
    await expect(h1).toHaveCount(1);
    await expect(h1).toHaveAccessibleName(NAME);
    await expect(page.locator('.hero__value')).toContainText('6-layer ECUs');

    const stats = page.locator('.hero__stats .stat');
    await expect(stats).toHaveCount(3);
    for (const [i, [value, label]] of STATS.entries()) {
      // The counter settles on the exact text; the visually-hidden copy always has it.
      await expect(stats.nth(i).locator('.stat__value')).toContainText(value, { timeout: 5000 });
      await expect(stats.nth(i).locator('.stat__label')).toHaveText(label);
    }

    await expect(page.getByRole('link', { name: 'View projects' })).toHaveAttribute(
      'href',
      '/projects',
    );
    await expect(page.getByRole('link', { name: 'Contact', exact: true }).last()).toHaveAttribute(
      'href',
      '/contact',
    );
    const socials = page.getByRole('list', { name: 'Elsewhere' }).first();
    await expect(socials.getByRole('link')).toHaveCount(3);
    await expect(page.locator('.hero__cue')).toHaveAttribute('href', '#projects');
  });

  test('the name settles to its exact text after the loader', async ({ page }) => {
    await page.goto('/');
    const visual = page.locator('h1 [aria-hidden="true"]');
    await expect(visual).toHaveText(NAME, { timeout: 5000 });
  });
});

plain.describe('hero without JavaScript', () => {
  plain.use({ javaScriptEnabled: false });

  plain('the h1 and stats are in the HTML and visible', async ({ page }) => {
    await page.goto('/');
    const h1 = page.locator('h1');
    await expect(h1).toBeVisible();
    await expect(h1).toHaveText(NAME);
    for (const [value] of STATS) {
      await expect(page.locator('.hero__stats')).toContainText(value);
    }
  });
});

test.describe('featured projects', () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test('cards are single links to their pages, with up to two metrics', async ({ page }) => {
    await page.goto('/');
    const cards = page.locator('#projects .featured__card');
    await expect(cards).toHaveCount(5);
    for (const card of await cards.all()) {
      await expect(card.locator('a')).toHaveCount(1);
      expect(await card.locator('.pcard__metrics li').count()).toBeLessThanOrEqual(2);
    }
    await expect(cards.first().locator('a')).toHaveAttribute('href', '/projects/six-layer-ecu');
    await expect(
      page.locator('#projects').getByRole('link', { name: 'All projects →' }),
    ).toHaveAttribute('href', '/projects');
  });

  test('keyboard focus scrolls the strip to the card and asks the scene to light its prop', async ({
    page,
    browserName,
  }) => {
    test.skip(tabSkipsLinks(browserName), TAB_SKIPS_LINKS);
    await page.goto('/');
    await page.evaluate(() => {
      (window as unknown as { __hl: string[] }).__hl = [];
      document.addEventListener('hvs:scene-highlight', (e) =>
        (window as unknown as { __hl: string[] }).__hl.push(
          (e as CustomEvent<{ ids: string[] }>).detail.ids.join(','),
        ),
      );
    });
    await expect(page.locator('#projects')).toHaveAttribute('data-hscroll', 'on');
    const last = page.locator('[data-project="orion-website"]');
    await last.locator('a').focus();
    await expect(last).toHaveAttribute('data-highlighted', '');
    await expect(last).toBeInViewport({ ratio: 0.9 });
    await expect
      .poll(() => page.evaluate(() => (window as unknown as { __hl: string[] }).__hl.at(-1)))
      .toBe('billboard-orion-website');
    await page.keyboard.press('Shift+Tab');
    const prev = page.locator('[data-project="verse-job-tracker"]');
    await expect(prev).toHaveAttribute('data-highlighted', '');
    await expect(last).not.toHaveAttribute('data-highlighted', '');
  });
});

test.describe('featured projects on mobile', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('stack, not a pinned strip', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('#projects')).not.toHaveAttribute('data-hscroll', 'on');
    const boxes = await page
      .locator('#projects .featured__card')
      .evaluateAll((els) => els.map((e) => e.getBoundingClientRect().left));
    expect(new Set(boxes.map(Math.round)).size).toBe(1); // one column
  });
});

test.describe('experience timeline', () => {
  const ROLES = [
    ['Sept 2023 – Apr 2024', 'Senior BMS Firmware Engineer', 'bms'],
    ['Apr 2024 – Jan 2025', 'Senior Data Acquisition Engineer', 'daq'],
    ['Mar 2025 – Sept 2026', 'Lead, Embedded Systems & Driverless Team', 'lead'],
  ] as const;

  test('three roles in date order, formatted dates, links to their anchors', async ({ page }) => {
    await page.goto('/');
    const items = page.locator('#experience .tl');
    await expect(items).toHaveCount(3);
    for (const [i, [period, role, anchor]] of ROLES.entries()) {
      const item = items.nth(i);
      await expect(item.locator('.tl__period')).toHaveText(period);
      await expect(item.getByRole('heading')).toHaveText(role);
      await expect(item.getByRole('link', { name: `Details: ${role}` })).toHaveAttribute(
        'href',
        `/experience#${anchor}`,
      );
    }
    await expect(
      page.locator('#experience').getByRole('link', { name: 'Full experience →' }),
    ).toHaveAttribute('href', '/experience');
  });

  test('the line draws with scroll and every node is reached at the end', async ({ page }) => {
    await page.goto('/');
    const tl = page.locator('.xp__timeline');
    await expect(tl).toHaveCSS('--draw', '0.0000');
    await page.locator('#experience .tl').last().scrollIntoViewIfNeeded();
    await page.evaluate(() => window.scrollBy(0, innerHeight));
    await expect
      .poll(() => tl.evaluate((e) => getComputedStyle(e).getPropertyValue('--draw')))
      .toBe('1.0000');
    await expect(page.locator('#experience .tl__node[data-reached]')).toHaveCount(3);
  });
});

test.describe('experience timeline, reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });

  test('shows the full line without scrolling', async ({ page }) => {
    await page.goto('/');
    const offset = await page
      .locator('.xp__line line')
      .first()
      .evaluate((l) => getComputedStyle(l).strokeDashoffset);
    expect(parseFloat(offset)).toBe(0);
  });
});

test.describe('skills', () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test('four clusters; evidence chips are toggles; the rest is one link away', async ({ page }) => {
    await page.goto('/');
    const skills = page.locator('#skills');
    await expect(skills.locator('.skills__group')).toHaveCount(4);
    await expect(skills.getByRole('heading', { level: 3 })).toHaveText([
      'Software',
      'Embedded & Firmware',
      'Data & Networking',
      'AI/ML',
    ]);
    await expect(skills.getByRole('link', { name: 'All skills →' })).toHaveAttribute(
      'href',
      '/skills',
    );
    // Rust has no project evidence in the resume: a label, not a control.
    await expect(skills.getByRole('button', { name: /^Rust/ })).toHaveCount(0);
    await expect(skills.getByText('Rust', { exact: true })).toBeVisible();
  });

  test('keyboard: focus lights related cards and props; Enter pins it', async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => {
      (window as unknown as { __hl: string[] }).__hl = [];
      document.addEventListener('hvs:scene-highlight', (e) =>
        (window as unknown as { __hl: string[] }).__hl.push(
          (e as CustomEvent<{ ids: string[] }>).detail.ids.join(','),
        ),
      );
    });
    const react = page.locator('#skills').getByRole('button', { name: /^React/ });
    await expect(react).toHaveAccessibleName(/used in .*Orion/);
    await react.focus();
    const related = page.locator('.featured__card[data-related]');
    await expect(related).toHaveCount(2);
    await expect(page.locator('[data-project="orion-website"]')).toHaveAttribute(
      'data-related',
      '',
    );
    expect(
      await page.evaluate(() => (window as unknown as { __hl: string[] }).__hl.at(-1)),
    ).toContain('billboard-orion-website');

    await page.keyboard.press('Enter');
    await expect(react).toHaveAttribute('aria-pressed', 'true');
    await react.evaluate((e) => (e as HTMLElement).blur()); // pinned: losing focus keeps it
    await expect(related).toHaveCount(2);
    await react.focus();
    await page.keyboard.press('Enter');
    await expect(react).toHaveAttribute('aria-pressed', 'false');
    await page.keyboard.press('Tab'); // the next chip takes over
    await expect(react).not.toHaveAttribute('data-highlighted', '');
    await expect(page.locator('#skills [data-highlighted]')).toHaveCount(1);
  });
});

test.describe('skills on touch', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test('a tap toggles the highlight', async ({ page }) => {
    await page.goto('/');
    const can = page.locator('#skills').getByRole('button', { name: /^CAN Bus/ });
    await can.scrollIntoViewIfNeeded();
    await can.tap();
    await expect(can).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('[data-project="six-layer-ecu"]')).toHaveAttribute(
      'data-related',
      '',
    );
    await can.tap();
    await expect(can).toHaveAttribute('aria-pressed', 'false');
    await expect(page.locator('.featured__card[data-related]')).toHaveCount(0);
  });
});

test.describe('contact CTA', () => {
  test('a large framed link to /contact and the address as a mailto link', async ({ page }) => {
    await page.goto('/');
    const cta = page.locator('#contact');
    await expect(cta).toHaveAttribute('data-scene-section', 'contact');
    await expect(cta.getByRole('link', { name: /^Open a channel/ })).toHaveAttribute(
      'href',
      '/contact',
    );
    await expect(cta.locator('.cta__address')).toHaveAttribute('href', /^mailto:.+@.+/);
  });

  test('copy email: clipboard write, announced toast, success state', async ({
    page,
    context,
    browserName,
  }) => {
    // WebKit has no clipboard permissions to grant: writes from a click are allowed already.
    if (browserName === 'chromium')
      await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.goto('/');
    const address = (await page.locator('#contact-email').textContent())!.trim();
    const copy = page.locator('#contact').getByRole('button', { name: 'Copy email' });
    await copy.click();
    const toast = page.locator('[data-toast-region][aria-live="polite"] .toast');
    await expect(toast).toHaveText(/Email copied/);
    await expect(copy).toHaveAttribute('data-state', 'success');
    // Reading back needs a user gesture in WebKit; the write itself is proven by the toast.
    if (browserName === 'chromium')
      expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(address);
  });

  test('copy email fallback: the address is selected when the clipboard refuses', async ({
    page,
  }) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'clipboard', {
        value: { writeText: () => Promise.reject(new Error('NotAllowedError')) },
      });
    });
    await page.goto('/');
    await page.locator('#contact').getByRole('button', { name: 'Copy email' }).click();
    await expect(page.locator('.toast')).toHaveText(/Email selected/);
    const address = (await page.locator('#contact-email').textContent())!.trim();
    expect(await page.evaluate(() => getSelection()?.toString().trim())).toBe(address);
  });
});

plain.describe('contact CTA without JavaScript', () => {
  plain.use({ javaScriptEnabled: false });

  plain('no copy button is offered; the mailto link remains', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('#contact .cta__copy')).toBeHidden();
    await expect(page.locator('#contact .cta__address')).toBeVisible();
  });
});
