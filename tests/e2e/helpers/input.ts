/**
 * Device-neutral input for specs that run on desktop and phone projects (phase 10 T5).
 */
import type { Page } from '@playwright/test';

/**
 * A user scroll by `dy` px: the wheel where there is one; mobile WebKit has no wheel in
 * Playwright, so there it scrolls the document (the same scroll events a swipe produces).
 */
export async function scrollAsUser(page: Page, dy: number): Promise<void> {
  try {
    await page.mouse.wheel(0, dy);
  } catch (e) {
    if (!/not supported/i.test(String(e))) throw e;
    await page.evaluate((by) => window.scrollBy({ top: by, behavior: 'instant' }), dy);
  }
}

/** Follow a primary nav link: straight from the bar, or through the menu at phone widths. */
export async function clickNav(page: Page, label: string): Promise<void> {
  const open = page.getByRole('button', { name: 'Open menu' });
  if (await open.isVisible()) {
    const link = page.locator('#nav-menu').getByRole('link', { name: label, exact: true });
    // A navigation already in flight closes the menu when it starts (shell.ts); on a loaded
    // machine that can land just after the menu opened. A user would open it again; so do we.
    for (let attempt = 0; ; attempt++) {
      if (await open.isVisible()) await open.click();
      try {
        await link.click({ timeout: 3000 });
        return;
      } catch (e) {
        if (attempt >= 2) throw e;
      }
    }
  }
  await page
    .getByRole('navigation', { name: 'Primary' })
    .getByRole('link', { name: label, exact: true })
    .click();
}
