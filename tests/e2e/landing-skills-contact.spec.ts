/**
 * Landing page, part 2 (split from landing.spec.ts, phase 10 T7): the skills section and the
 * contact CTA (copy email, its fallback, and the no-JS mailto).
 */
import { test as plain } from '@playwright/test';
import { expect, test } from './fixtures';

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
