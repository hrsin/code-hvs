/**
 * Text against what is really painted behind it (helpers/contrast.ts), by night, at dusk and by day. With
 * the 3D off, the still picture of the city is behind the text: the same scene, holding still.
 */
import { expect, test } from './fixtures';
import { measureContrast } from './helpers/contrast';

test.skip(({ browserName }) => browserName !== 'chromium', 'the same pixels everywhere');
test.use({ reducedMotion: 'reduce' });

/**
 * Not measured: names that turn with the helix and dim as they go round the back (each comes to
 * the front, and its category lists it), the map's pins, which carry their own plate and move with
 * the map, the counters' strips of digits, all but one of them cut off, and the liquid and matrix
 * buttons, whose words are drawn on a canvas.
 */
const DRAWN =
  '.skill-strands__names, .home-map__pin, .roll__strip, .action--liquid[data-drawn], .keyed';

for (const theme of ['night', 'dusk', 'day'])
  for (const viewport of [
    { width: 1440, height: 900 },
    { width: 390, height: 844 },
  ])
    for (const [path, root] of [
      ['/', '.ui main'],
      ['/about', '.about'],
      ['/experience', '.about'],
      ['/skills', '.about'],
      ['/projects', '.about'],
      ['/contact', '.about'],
      ['/projects/six-layer-ecu', '.sc-root [role="dialog"]'],
    ] as const)
      test(`${path} by ${theme} at ${viewport.width}px`, async ({ page }) => {
        test.slow();
        await page.addInitScript((t) => localStorage.setItem('neon-deck:theme', t), theme);
        await page.setViewportSize(viewport);
        await page.goto(path);
        const failures = new Set<string>();
        let measured = 0;
        for (let i = 0; i < 12; i++) {
          await page.waitForTimeout(900);
          const runs = await measureContrast(page, root, DRAWN);
          measured += runs.length;
          for (const r of runs)
            if (r.ratio < r.required) failures.add(`${r.text} ${r.ratio.toFixed(2)}`);
          const more = await page.evaluate((sel) => {
            let el: Element | null = document.querySelector(sel);
            const scrolls = (x: Element) =>
              x.scrollHeight > x.clientHeight + 1 &&
              /auto|scroll/.test(getComputedStyle(x).overflowY);
            while (el && el !== document.body && !scrolls(el)) el = el.parentElement;
            if (el === document.body) el = null;
            const box = el ?? document.scrollingElement!;
            const before = box.scrollTop;
            box.scrollBy({ top: innerHeight * 0.8, behavior: 'instant' });
            return box.scrollTop > before;
          }, root);
          if (!more) break;
        }
        expect(measured).toBeGreaterThan(8);
        expect([...failures]).toEqual([]);
      });

for (const theme of ['night', 'dusk', 'day'])
  for (const width of [1440, 390])
    test(`the open menu by ${theme} at ${width}px`, async ({ page }) => {
      await page.addInitScript((t) => localStorage.setItem('neon-deck:theme', t), theme);
      await page.setViewportSize({ width, height: 900 });
      await page.goto('/about');
      await page.locator('.metro__toggle').click();
      await expect(page.locator('.metro__station').first()).toBeVisible();
      await page.waitForTimeout(1500); // the panel opens
      // the helper leaves out what lies at a link, taking it for a bar over the words; here the words are the links
      await page.addStyleTag({ content: '.metro__menu * { pointer-events: none !important }' });
      // not the board: it is a picture of one, with its dots over its letters, and hidden from screen readers
      const runs = await measureContrast(page, '.metro__menu', '.metro__board');
      expect(runs.length).toBeGreaterThan(5);
      expect(runs.filter((r) => r.ratio < r.required).map((r) => `${r.text} ${r.ratio}`)).toEqual(
        [],
      );
    });

test("by day on a phone without WebGL the map's words can be read", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('neon-deck:theme', 'day');
    const real = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (
      this: HTMLCanvasElement,
      kind: string,
      ...a: []
    ) {
      return /webgl/.test(kind) ? null : real.call(this, kind, ...a);
    } as typeof real;
  });
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto('/about');
  await page.locator('.about__map').scrollIntoViewIfNeeded();
  await expect(page.locator('.home-map')).toHaveAttribute('data-map', 'off');
  await page.locator('.home-map__step').first().scrollIntoViewIfNeeded();
  const runs = await measureContrast(page, '.home-map');
  expect(runs.length).toBeGreaterThan(1);
  expect(runs.filter((r) => r.ratio < r.required).map((r) => `${r.text} ${r.ratio}`)).toEqual([]);
});

test('by day a focus ring and selected text stand out', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('neon-deck:theme', 'day'));
  await page.goto('/contact');
  const link = page.locator('.foot a').first();
  await page.keyboard.press('Tab');
  await link.focus();
  await expect(link).toHaveCSS('outline-color', 'rgb(238, 191, 98)'); // gold on the dark strip
  const chosen = await page.locator('.write__email').evaluate((el) => {
    const { color, backgroundColor } = getComputedStyle(el, '::selection');
    return [color, backgroundColor];
  });
  expect(chosen).toEqual(['rgb(6, 20, 24)', 'rgb(238, 191, 98)']);
  await page.goto('/projects/six-layer-ecu');
  const back = page.getByRole('dialog').getByRole('button', { name: 'Back', exact: true });
  await page.keyboard.press('Shift');
  await back.focus();
  await expect(back).toHaveCSS('outline-color', 'rgb(107, 67, 12)'); // bronze on the pale stone
});
