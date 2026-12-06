import { expect, test, tabSkipsLinks, TAB_SKIPS_LINKS, type Page } from './fixtures';
import { ROUTES } from './routes';

test.use({ labSession: true }); // ROUTES includes /lab

/**
 * 200% browser zoom at 1280×800 lays out like a 640×400 CSS-pixel viewport; 400% at 1280×1024
 * like 320×256, the WCAG 1.4.10 reflow case (phase 10 T2).
 */
const SIZES = [
  { name: '360', width: 360, height: 740 },
  { name: '768', width: 768, height: 1024 },
  { name: '1280', width: 1280, height: 800 },
  { name: '1920', width: 1920, height: 1080 },
  { name: '2560', width: 2560, height: 1440 },
  { name: '1280@200%', width: 640, height: 400 },
  { name: '1280@400%', width: 320, height: 256 },
] as const;

async function layoutIssues(page: Page) {
  return page.evaluate(() => {
    const doc = document.documentElement;
    const issues: string[] = [];
    if (doc.scrollWidth > doc.clientWidth)
      issues.push(`horizontal overflow ${doc.scrollWidth}>${doc.clientWidth}`);
    const header = document.getElementById('site-header')!.getBoundingClientRect();
    const h1 = document.querySelector('h1')!.getBoundingClientRect();
    if (h1.top < header.bottom) issues.push(`h1 under the nav (${h1.top} < ${header.bottom})`);
    // Anything visible poking past the right edge (ignores fixed decorative layers). A live
    // horizontal strip (hscroll) overflows on purpose: its section clips it and scroll slides it.
    for (const el of document.querySelectorAll<HTMLElement>('main *, footer *, header *')) {
      if (el.closest('[data-hscroll="on"] [data-hscroll-track]')) continue;
      const r = el.getBoundingClientRect();
      if (
        r.width &&
        r.right > doc.clientWidth + 1 &&
        getComputedStyle(el).visibility !== 'hidden'
      ) {
        issues.push(
          `${el.tagName.toLowerCase()}.${el.className} overflows by ${Math.round(r.right - doc.clientWidth)}px`,
        );
        break;
      }
    }
    return issues;
  });
}

for (const size of SIZES) {
  test.describe(`at ${size.name}`, () => {
    test.use({ viewport: { width: size.width, height: size.height } });
    // No phone is this wide; the desktop projects cover it (and at DPR 3 the frame is 9× the pixels).
    test.skip(({ isMobile }) => isMobile && size.width > 1280, 'desktop width on a phone profile');

    test('every route lays out without overflow or nav overlap', async ({ page }) => {
      for (const route of ROUTES) {
        await page.goto(route);
        expect(await layoutIssues(page), route).toEqual([]);
      }
    });

    test('keyboard focus order: skip link, nav, then page content', async ({
      page,
      browserName,
    }) => {
      test.skip(tabSkipsLinks(browserName), TAB_SKIPS_LINKS);
      await page.goto('/projects');
      await page.keyboard.press('Tab');
      await expect(page.locator('.skip-link')).toBeFocused();
      await page.keyboard.press('Tab');
      await expect(page.locator('.nav__logo')).toBeFocused();
      // Walk the header; the first stop after it must be inside <main>.
      let inMain = false;
      for (let i = 0; i < 8 && !inMain; i++) {
        await page.keyboard.press('Tab');
        inMain = await page.evaluate(() => !!document.activeElement?.closest('main'));
        const inHeader = await page.evaluate(
          () => !!document.activeElement?.closest('#site-header'),
        );
        if (!inMain)
          expect(inHeader, 'focus left the header for somewhere other than main').toBe(true);
      }
      expect(inMain).toBe(true);
      // Focus stays visible: the focused element is inside the viewport and has an outline.
      const ring = await page.evaluate(() => {
        const el = document.activeElement as HTMLElement;
        const r = el.getBoundingClientRect();
        return {
          outline: getComputedStyle(el).outlineStyle,
          inView: r.top >= 0 && r.bottom <= innerHeight,
        };
      });
      expect(ring.outline).not.toBe('none');
      expect(ring.inView).toBe(true);
    });
  });
}

test.describe('skip link', () => {
  test('moves focus into main', async ({ page, browserName }) => {
    test.skip(tabSkipsLinks(browserName), TAB_SKIPS_LINKS);
    await page.goto('/skills');
    await page.keyboard.press('Tab');
    await page.keyboard.press('Enter');
    await expect(page.locator('main#main')).toBeFocused();
  });
});
