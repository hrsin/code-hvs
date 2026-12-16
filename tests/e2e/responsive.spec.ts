import { expect, test, type Page } from './fixtures';
import { CITY_ROUTES, SHELL_ROUTES } from './routes';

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
    // Without 3D the sections stand one under another: one that is shorter than its content hides it.
    for (const glass of document.querySelectorAll<HTMLElement>('.panel__glass'))
      if (glass.scrollHeight > glass.clientHeight + 2)
        issues.push(
          `#${glass.closest('section')?.id} cut short: ${glass.scrollHeight}>${glass.clientHeight}`,
        );
    // Text poking past the right edge of what it can be read in. Pictures may bleed.
    const root =
      document.querySelector('[role="dialog"]') ?? document.querySelector('.about') ?? doc;
    for (const el of root.querySelectorAll<HTMLElement>(
      'h1, h2, h3, p, li, a, label, input, select, textarea',
    )) {
      if (el.closest('[aria-hidden="true"], [inert], svg')) continue;
      const r = el.getBoundingClientRect();
      if (
        r.width > 1 &&
        r.right > doc.clientWidth + 1 &&
        getComputedStyle(el).visibility !== 'hidden'
      )
        issues.push(
          `${el.tagName.toLowerCase()}.${el.className} overflows by ${Math.round(r.right - doc.clientWidth)}px`,
        );
    }
    return issues.slice(0, 4);
  });
}

for (const size of SIZES) {
  test.describe(`at ${size.name}`, () => {
    test.use({ viewport: { width: size.width, height: size.height } });
    // No phone is this wide; the desktop projects cover it (and at DPR 3 the frame is 9× the pixels).
    test.skip(({ isMobile }) => isMobile && size.width > 1280, 'desktop width on a phone profile');

    test('every page lays out without overflow', async ({ page }) => {
      for (const route of [...CITY_ROUTES, ...SHELL_ROUTES]) {
        await page.goto(route);
        expect(await layoutIssues(page), route).toEqual([]);
      }
    });
  });
}
