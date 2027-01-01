/**
 * The 3D city itself, drawn in software here (SwiftShader), so it runs on its lowest level and is
 * given plenty of time. What it looks like is checked by eye; these check that it starts, moves
 * with the page, gives way to the still picture, and keeps clear of data savers.
 *
 * `@once`: desktop Chromium is enough. Pixel 7 is the same engine and these set their own window, so it
 * leaves them out (playwright.config.ts, ADR-130). CI splits this file by count: keep slow tests apart.
 */
import sharp from 'sharp';
import { beenHere, CITY_TEST, drawn, expect, heading, test, type Page } from './fixtures';
import { trackErrors } from './helpers/integrity';

test.use({ sceneQuality: 'auto', viewport: { width: 900, height: 600 } });
test.skip(({ browserName }) => browserName !== 'chromium', 'one software renderer is enough');
test.beforeEach(() => test.setTimeout(CITY_TEST));

const state = (page: Page) => page.locator('html');

test(
  'builds, and goes to a section by key and from its link',
  { tag: '@once' },
  async ({ page }) => {
    // Straight there: the flight takes 36 frames, and a CI runner draws one every 5 s (timeline.test.ts flies it).
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const errors = trackErrors(page);
    await page.goto('/?quality=low');
    await expect(state(page)).toHaveAttribute('data-city', 'ready');
    await expect(page.locator('.stage')).toBeVisible();
    // the arrow keys stop at each of the three roles (holds.test.ts, scroll.test.ts), and then go on
    const at = () => page.evaluate(() => scrollY);
    for (const id of ['about', 'about', 'about', 'projects']) {
      const before = await at();
      await page.keyboard.press('ArrowDown');
      await expect.poll(at, { timeout: 90_000 }).toBeGreaterThan(before);
      await expect(page.locator(`#${id}`)).toHaveAttribute('data-on', 'true', { timeout: 90_000 });
    }
    await page.getByRole('navigation', { name: 'Sections' }).locator('button').last().click();
    await expect(page.locator('#contact')).toHaveAttribute('data-on', 'true', { timeout: 90_000 });
    expect(errors).toEqual([]);
  },
);

test(
  'the home page is there after a page opened by its address',
  { tag: '@once' },
  async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/contact?quality=low');
    await expect(state(page)).toHaveAttribute('data-city', 'ready');
    await expect(page.locator('.ui .panel')).toHaveCount(0); // not made until the page is left (ADR-107)
    await page.getByRole('button', { name: 'Back to the city' }).click();
    await expect(page.locator('#hero')).toHaveAttribute('data-on', 'true', { timeout: 90_000 });
    await expect(page.locator('#hero')).toBeVisible();
    await expect(page.locator('#skills')).toBeHidden(); // only the section the city is at
  },
);

test('the rest of the city is loaded for the first flight, which can be called off; it takes the place of the page, and Escape gives it back', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'not offered on a phone: see "on a touch device"');
  test.setTimeout(480_000); // two loads and two flights, on a runner that draws a frame in seconds
  await page.setViewportSize({ width: 1440, height: 810 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const errors = trackErrors(page);
  await page.goto('/?quality=low#skills');
  await expect(page.locator('#skills')).toHaveAttribute('data-on', 'true', { timeout: 90_000 });

  // a strip along the foot, so that the tree keeps its signs
  await expect(page.locator('#skills').getByRole('heading', { level: 2 })).toBeVisible();
  const strip = (await page.locator('#skills .sign').first().boundingBox())!;
  expect(strip.height).toBeLessThanOrEqual(90);
  await expect(page.locator('#skills').getByRole('link', { name: 'All skills' })).toBeVisible();

  // one category of the skills, and all of them again
  const show = page.getByRole('group', { name: 'Show skills' });
  await show.getByRole('button', { name: 'AI/ML' }).click();
  await expect(show.getByRole('button', { name: 'AI/ML' })).toHaveAttribute('aria-pressed', 'true');
  await show.getByRole('button', { name: 'All' }).click();
  await expect(show.getByRole('button', { name: 'All' })).toHaveAttribute('aria-pressed', 'true');

  const panel = page.locator('.fetch');
  const bar = page.getByRole('progressbar', { name: 'The rest of the city' });
  const flying = page.getByRole('group', { name: 'Flying' });
  await expect(panel).toBeHidden();
  const at = await page.evaluate(() => scrollY);

  // called off midway: the page is as it was
  await page.keyboard.press('f');
  await expect(bar).toBeVisible({ timeout: 90_000 });
  await expect(panel.getByRole('status')).toHaveText('Getting the rest of the city ready');
  await page.keyboard.press('Escape');
  await expect(panel).toBeHidden({ timeout: 90_000 });
  await expect(flying).toHaveCount(0);
  await expect(page.locator('.ui main')).not.toHaveAttribute('inert');
  expect(await page.evaluate(() => scrollY)).toBe(at);

  // asked for again, it goes on from there and takes off
  await page.keyboard.press('f');
  await expect(flying).toBeVisible({ timeout: 180_000 });
  await expect(panel).toBeHidden();
  await expect(page.locator('.ui main')).toHaveAttribute('inert', '');
  await page.keyboard.press('ArrowDown'); // steers the car, and no longer turns the page
  // the space bar changes the view, which says its name for a moment (flying.test.ts has the other keys)
  const sight = page.locator('.sight');
  await expect(sight).toBeEmpty();
  await page.keyboard.press('Space');
  await expect(sight).not.toBeEmpty({ timeout: 90_000 });
  await page.keyboard.press('Escape');
  await expect(flying).toHaveCount(0, { timeout: 90_000 });
  await expect(page.locator('.ui main')).not.toHaveAttribute('inert');
  expect(await page.evaluate(() => scrollY)).toBe(at);
  await expect(page).toHaveURL(/#skills$/);

  // a second flight has nothing to load
  await page.evaluate(() => {
    const el = document.querySelector<HTMLElement>('.fetch')!;
    new MutationObserver(() => {
      if (el.dataset.on === 'true') document.documentElement.dataset.loadedAgain = '';
    }).observe(el, { attributes: true });
  });
  await page.keyboard.press('f');
  await expect(flying).toBeVisible({ timeout: 90_000 });
  await expect(page.locator('html')).not.toHaveAttribute('data-loaded-again');
  expect(errors).toEqual([]);
});

for (const [width, height] of [
  [1280, 800],
  [1920, 1080],
] as const)
  test(
    `the projects plate stands clear of the front panel at ${width}px`,
    { tag: '@once' },
    async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.setViewportSize({ width, height });
      await page.goto('/?quality=low#projects');
      const section = page.locator('#projects');
      await expect(section).toHaveAttribute('data-on', 'true', { timeout: 90_000 });
      const plate = section.locator('.project-plate');
      // drawn in software, a frame can take seconds: the first one with the plate in it has to come
      const spot = (k: string) =>
        section.evaluate((el, k) => parseFloat(el.style.getPropertyValue(`--spot-${k}`)), k);
      await expect.poll(() => spot('w'), { timeout: 90_000 }).toBeGreaterThan(0);
      const box = (await plate.boundingBox())!;
      expect(box.x + box.width <= (await spot('x')) || box.y >= (await spot('y'))).toBe(true);
      await expect(section.locator('.demo')).toHaveCount(0);

      // pressed quickly, everything ends on the project that ends in front
      const next = section.getByRole('button', { name: 'Next project' });
      await next.evaluate((b) => [1, 2, 3].forEach(() => (b as HTMLElement).click()));
      await expect(plate).toContainText('4 of 5', { timeout: 60_000 });
      await expect(section.getByRole('link', { name: /^Open project/ })).toHaveAttribute(
        'href',
        `/projects/${await plate.getAttribute('data-project')}`,
      );
      // said once, not by a second live region too
      await expect(
        page.locator('[role=status], [aria-live]').filter({ hasText: 'Verse' }),
      ).toHaveCount(1);
      // the space bar presses the button, and does not fly on
      await next.focus();
      await page.keyboard.press('Space');
      await expect(plate).toContainText('5 of 5', { timeout: 60_000 });
      // closing the project gives the link its focus back
      const open = section.getByRole('link', { name: /^Open project/ });
      await open.focus();
      await page.keyboard.press('Enter');
      await expect(page.getByRole('dialog')).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(open).toBeFocused({ timeout: 60_000 });

      // and it follows the window
      await page.setViewportSize({ width: 900, height: 600 });
      await expect
        .poll(
          async () => {
            const b = (await plate.boundingBox())!;
            return b.x >= 0 && b.x + b.width <= 900 && b.y >= 0 && b.y + b.height <= 600;
          },
          { timeout: 90_000 },
        )
        .toBe(true);
    },
  );

test.describe('the picture itself', () => {
  test.use({ everyPixel: true });

  test("the words on the front project's panel are whole", { tag: '@once' }, async ({ page }) => {
    // by night, where the share below was measured: dusk's light makes the same white words dimmer
    await page.addInitScript(() => localStorage.setItem('neon-deck:theme', 'night'));
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/?quality=low#projects');
    await expect(page.locator('.project-plate')).toBeVisible({ timeout: 180_000 });
    await drawn(page); // the picture gathers over several frames
    const spot = await page.locator('#projects').evaluate((el) => {
      const read = (k: string) => parseFloat(el.style.getPropertyValue(`--spot-${k}`));
      return { x: read('x'), y: read('y'), w: read('w') };
    });
    const tall = spot.w * (3.4 / 2.7);
    const png = await page.screenshot({
      clip: {
        x: spot.x + spot.w * 0.06,
        y: spot.y - tall * 0.84,
        width: spot.w * 0.88,
        height: tall * 0.2,
      },
    });
    // The share of the picture that is fully white. Drawn at the city's own resolution and scaled up, thin strokes got
    // lost and the rest were grey: 0.09. Drawn at every pixel of the screen: 0.15.
    // Counted here and not in the page, which is busy drawing the city: without a graphics card that took minutes.
    const { data, info } = await sharp(png)
      .removeAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });
    let n = 0;
    for (let i = 0; i < data.length; i += info.channels)
      if (Math.min(data[i]!, data[i + 1]!, data[i + 2]!) >= 195) n++;
    const white = n / (info.width * info.height);
    expect(white).toBeGreaterThan(0.115);
  });
});

test('the name stands clear of the statue', { tag: '@once' }, async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/?quality=low');
  const words = page.locator('#hero .headline__line');
  await expect(words).toHaveCount(2);
  const clear = (width: number) =>
    words.evaluateAll((els, width) => {
      const [a, b] = els.map((e) => e.getBoundingClientRect());
      // two lines, and both end where its wing begins
      return b!.top > a!.top && Math.max(a!.right, b!.right) < width * 0.57;
    }, width);
  await expect.poll(() => clear(1280)).toBe(true);
  await page.setViewportSize({ width: 1920, height: 1080 });
  await expect.poll(() => clear(1920), { timeout: 90_000 }).toBe(true); // fitted again, when the page has time
});

test('the form hangs in the window, holds still while in use, and can all be reached', async ({
  page,
  isMobile,
}) => {
  await page.setViewportSize({ width: 1280, height: 600 });
  await page.goto('/?quality=low#contact');
  const section = page.locator('#contact');
  const write = section.getByRole('button', { name: 'Write a message' });
  await expect(write).toBeVisible({ timeout: 180_000 });
  await write.click();
  await expect(section).toHaveAttribute('data-placed', 'true', { timeout: 60_000 });
  await expect(section.locator(isMobile ? '.contact__top h2' : '[name=name]')).toBeFocused();
  const pane = section.locator('.panel__sign');
  // a first visit's question along the foot of the page does not cover it
  const bar = (await page.locator('.consent').boundingBox())!;
  const hung = (await pane.boundingBox())!;
  expect(hung.y + hung.height).toBeLessThanOrEqual(bar.y);
  // the space bar presses it too: nothing is filled in yet, and the form says so
  await section.getByRole('button', { name: 'Transmit' }).focus();
  await page.keyboard.press('Space');
  await expect(section.locator('.form__status')).toHaveText('Please fix the highlighted fields.');
  await section.locator('[name=name]').focus();
  const before = await pane.boundingBox();
  await page.mouse.move(1200, 100); // the camera leans after the pointer
  await drawn(page);
  expect(await pane.boundingBox()).toEqual(before);
  await section.locator('[name=name]').fill('Ada');
  await section.locator('[name=email]').fill('ada@example.com');
  await section.locator('[name=subject]').selectOption({ index: 1 });
  await section.locator('[name=message]').fill('A question about a role on your team.');
  const send = section.getByRole('button', { name: 'Transmit' });
  await send.scrollIntoViewIfNeeded();
  await expect(send).toBeInViewport({ ratio: 1 });
  await send.click();
  await expect(section.locator('.form__status')).toHaveAttribute('data-phase', 'sent', {
    timeout: 60_000,
  });
});

test('the contact plate opens the form in the left window, and takes it back', async ({
  page,
  isMobile,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/?quality=low#contact');
  const section = page.locator('#contact');
  const write = section.getByRole('button', { name: 'Write a message' });
  await expect(write).toBeVisible({ timeout: 180_000 });
  await expect(section.locator('form')).toBeHidden();
  await expect(section.getByRole('link', { name: 'code.hvs@gmail.com' })).toBeVisible();
  for (const name of ['GitHub', 'LinkedIn', 'Résumé'])
    await expect(section.getByRole('link', { name })).toBeVisible();
  await expect(section.getByRole('heading', { level: 2 })).toHaveCount(1); // of those a screen reader finds

  await write.focus();
  await page.keyboard.press('Enter');
  const name = section.locator('[name=name]');
  // with a finger only to the heading: its keyboard would come up over the form before that has been seen
  await expect(isMobile ? section.locator('.contact__top h2') : name).toBeFocused();
  await expect(write).toBeHidden();
  const pane = (await section.locator('.contact__pane').boundingBox())!;
  expect(pane.x).toBeGreaterThanOrEqual(80); // the list of sections is left of it
  expect(pane.x + pane.width).toBeLessThan(1440 * 0.4); // the monitors, the desk and the Herald to its right

  // shut by the keyboard: back at the plate, and what was typed is still there the next time
  await name.fill('Ada');
  await page.keyboard.press('Escape');
  await expect(section.locator('form')).toBeHidden();
  await expect(write).toBeFocused();
  await write.click();
  await expect(name).toHaveValue('Ada');
  await section.getByRole('button', { name: 'Close' }).click();
  await expect(write).toBeVisible();
});

test(
  'what is typed while the city is being built is still there afterwards',
  { tag: '@once' },
  async ({ context }) => {
    const page = await context.newPage(); // the fixture's own waits for the city in goto
    await beenHere(page);
    let release = () => {};
    const held = new Promise<void>((r) => (release = r));
    await page.route(/\/Engine\.[^/]*\.js/, async (route) => {
      await held;
      await route.continue();
    });
    await page.goto('/?quality=low#contact', { waitUntil: 'domcontentloaded' });
    const message = page.locator('#contact [name=message]');
    await message.evaluate((el: HTMLTextAreaElement) => {
      const set = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!;
      set.call(el, 'Half a message');
      el.dispatchEvent(new Event('input', { bubbles: true })); // the section may still be out of sight
    });
    release();
    await expect(state(page)).toHaveAttribute('data-city', 'ready', { timeout: CITY_TEST });
    await expect(message).toHaveValue('Half a message');
    await expect(page.locator('.contact__pane')).not.toHaveAttribute('hidden'); // and not shut away
  },
);

test("on a phone, a first visit's question leaves the form's button free", async ({ context }) => {
  const page = await context.newPage(); // the fixture's own waits for the city in goto
  await beenHere(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.route(/\/Engine\.[^/]*\.js/, () => {}); // never answered: the layout is the same without it
  await page.goto('/?quality=phone', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('.ui')).toHaveClass(/is-ready/);
  await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
  await expect(page.locator('#contact')).toHaveAttribute('data-on', 'true');
  const bar = (await page.locator('.consent').boundingBox())!;
  const write = page.locator('#contact').getByRole('button', { name: 'Write a message' });
  const plate = (await write.boundingBox())!;
  expect(plate.y + plate.height).toBeLessThanOrEqual(bar.y);
  // and on a small one the button stays on its plate
  await page.setViewportSize({ width: 360, height: 740 });
  const sign = (await page.locator('.contact__plate').boundingBox())!;
  const key = (await write.boundingBox())!;
  expect(key.x + key.width).toBeLessThanOrEqual(sign.x + sign.width - 12);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight)); // the page grew longer
  await expect(page.locator('#contact')).toHaveAttribute('data-on', 'true');
  await write.click();
  const send = (await page.locator('#contact .form__send').boundingBox())!;
  expect(send.y + send.height).toBeLessThanOrEqual(bar.y);
});

test('by day the section one is in stands on a dark ground in the rail', async ({ context }) => {
  const page = await context.newPage(); // the fixture's own waits for the city in goto
  await beenHere(page);
  await page.addInitScript(() => localStorage.setItem('neon-deck:theme', 'day'));
  await page.route(/\/Engine\.[^/]*\.js/, () => {}); // never answered: the rail is the same without it
  await page.goto('/?quality=low', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('.ui')).toHaveClass(/is-ready/);
  await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
  const here = page.locator('.rail__item.is-active');
  await expect(here).toContainText('Contact');
  const ground = await here.evaluate((el) => getComputedStyle(el, '::after').backgroundColor);
  expect(ground).toBe('rgba(6, 20, 24, 0.86)');
});

for (const [width, height] of [
  [844, 390],
  [1024, 768],
  [1280, 600],
] as const)
  test(
    `the plates hold what is on them at ${width} x ${height}`,
    { tag: width === 844 ? [] : '@once' },
    async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.setViewportSize({ width, height });
      await page.goto('/?quality=low');
      await page.getByRole('button', { name: 'Decline' }).click();
      for (const id of ['about', 'projects', 'contact']) {
        const section = page.locator(`#${id}`);
        await page.evaluate((id) => (location.hash = id), id);
        await expect(section).toHaveAttribute('data-on', 'true', { timeout: 90_000 });
        const plate = (await section.locator('.sign:visible').first().boundingBox())!;
        expect(plate.y, id).toBeGreaterThanOrEqual(0);
        expect(plate.y + plate.height, id).toBeLessThanOrEqual(height);
        // nothing wider than the room there is for it
        const over = await section.evaluate((el) =>
          [...el.querySelectorAll<HTMLElement>('.figure, .project-plate__turn, .panel__glass')]
            .filter((e) => e.offsetWidth && e.scrollWidth > e.clientWidth + 1)
            .map((e) => `${e.className} ${e.scrollWidth} > ${e.clientWidth}`),
        );
        expect(over, id).toEqual([]);
      }
    },
  );

test('on a phone held sideways the skills stay in one line under the tree', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 844, height: 390 });
  await page.goto('/?quality=low#skills');
  await expect(page.locator('#skills')).toHaveAttribute('data-on', 'true', { timeout: 90_000 });
  const strip = page.locator('.skill-signs');
  await expect(strip).toBeVisible({ timeout: 90_000 });
  expect((await strip.boundingBox())!.height).toBeLessThan(72);
  const last = strip.getByRole('link', { name: 'All skills' });
  await last.focus(); // out of sight to the right, and brought into view
  await expect(last).toBeInViewport({ ratio: 0.9 });
});

test.describe('the opening, on a first visit', () => {
  // the fixture's own page has been here before, and waits for the city in goto
  const hold = async (page: Page) => {
    let release = () => {};
    const held = new Promise<void>((r) => (release = r));
    await page.route(/\/Engine\.[^/]*\.js/, async (route) => {
      await held;
      await route.continue();
    });
    return release;
  };
  const opening = (page: Page) => page.locator('.opening');
  /** The gates began to open at once, and a moment later they have gone: the page has taken over (ADR-138). */
  const opened = async (page: Page, by: string) => {
    await expect(state(page), by).not.toHaveAttribute('data-opening', { timeout: 500 });
    await expect(page.locator('#gates, .opening'), by).toHaveCount(0, { timeout: 3000 }); // 0.75 s
    await expect(page.locator('.ui'), by).toHaveClass(/is-ready/);
  };
  /** They were never shown. */
  const none = async (page: Page, why: string) => {
    await expect(page.locator('.ui'), why).toHaveClass(/is-ready/);
    await expect(page.locator('#gates:visible, .opening'), why).toHaveCount(0);
  };
  const TOO_QUICK =
    'on a touch device it is over in about a second (ADR-110): see the last test here';

  test('a slow city does not keep the visitor, nor move them when it comes', async ({
    context,
    isMobile,
  }) => {
    const page = await context.newPage();
    const errors = trackErrors(page);
    const release = await hold(page);
    await page.goto('/?quality=low', { waitUntil: 'domcontentloaded' });
    if (!isMobile) {
      await expect(opening(page)).toBeVisible();
      await expect(page.locator('#gates')).toBeVisible();
      await expect(page.locator('.hero__kicker')).toHaveCSS('opacity', '0'); // not through the letters
      await expect(page.getByRole('status').filter({ hasText: 'Building the city' })).toBeVisible();
    }
    await expect(heading(page)).toHaveAccessibleName('Harshvardhan Singh'); // there from the start
    await expect(page.locator('#gates, .opening')).toHaveCount(0, { timeout: 15_000 }); // 7 s, and 1.9 to open
    await expect(page.locator('.hero__kicker')).toHaveCSS('opacity', '1');
    await expect(page.locator('#hero')).toHaveAttribute('data-on', 'true');
    await expect(page.locator('.ui')).toHaveClass(/is-ready/);
    await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
    await expect(page.locator('#contact')).toHaveAttribute('data-on', 'true');
    release();
    await expect(state(page)).toHaveAttribute('data-city', 'ready', { timeout: CITY_TEST });
    await drawn(page);
    await expect(page.locator('#contact')).toHaveAttribute('data-on', 'true');
    expect(errors).toEqual([]);
  });

  test('a wheel, a key and the button each end it at once', async ({ context, isMobile }) => {
    test.skip(isMobile, TOO_QUICK);
    for (const on of ['wheel', 'key', 'Skip'] as const) {
      const page = await context.newPage(); // a tab of its own: a first visit again
      await hold(page);
      await page.goto('/?quality=low', { waitUntil: 'domcontentloaded' });
      await expect(opening(page)).toBeVisible();
      if (on === 'wheel') await page.mouse.wheel(0, 100);
      if (on === 'key') await page.keyboard.press('ArrowDown');
      if (on === 'Skip') await page.getByRole('button', { name: 'Skip' }).click();
      await opened(page, on);
      await page.close();
    }
  });

  test('a key that ends it does nothing else, and one alone does nothing', async ({
    context,
    isMobile,
  }) => {
    test.skip(isMobile, 'a phone has no keyboard');
    const page = await context.newPage();
    await hold(page);
    await page.goto('/?quality=low', { waitUntil: 'domcontentloaded' });
    await expect(opening(page)).toBeVisible();
    await page.evaluate(() =>
      addEventListener('keydown', (e) => (document.documentElement.dataset.heard = e.key)),
    );
    await page.keyboard.press('Control'); // silences a screen reader, and is no wish to get on
    await expect(opening(page)).toBeVisible();
    await expect(state(page)).toHaveAttribute('data-heard', 'Control');
    await page.keyboard.press('3'); // the city would fly to Skills
    await opened(page, '3');
    await expect(state(page)).toHaveAttribute('data-heard', 'Control');
    await page.keyboard.press('3'); // from now on it is the page's
    await expect(state(page)).toHaveAttribute('data-heard', '3');
  });

  test('a click ends it too, and a page opened meanwhile ends it for good', async ({
    context,
    isMobile,
  }) => {
    test.skip(isMobile, TOO_QUICK);
    const page = await context.newPage();
    await hold(page);
    await page.goto('/?quality=low', { waitUntil: 'domcontentloaded' });
    await expect(opening(page)).toBeVisible();
    await page.mouse.click(200, 200);
    await opened(page, 'click');
    await expect(page).toHaveURL(/quality=low$/); // it opened nothing behind it

    const other = await context.newPage();
    await hold(other);
    await other.goto('/?quality=low', { waitUntil: 'domcontentloaded' });
    await expect(opening(other)).toBeVisible();
    const go = (path: string) =>
      other.evaluate((p) => {
        history.pushState(null, '', p);
        dispatchEvent(new PopStateEvent('popstate'));
      }, path);
    await go('/about');
    await expect(opening(other)).toHaveCount(0);
    await go('/');
    await none(other, 'back from a page');
  });

  test('it plays once in a tab, and never where less motion is asked for or a section is', async ({
    context,
    isMobile,
  }) => {
    const page = await context.newPage();
    await hold(page);
    await page.goto('/?quality=low', { waitUntil: 'domcontentloaded' });
    if (isMobile) await expect(page.locator('.ui')).toHaveClass(/is-ready/);
    else await expect(opening(page)).toBeVisible();
    await page.reload({ waitUntil: 'domcontentloaded' });
    await none(page, 'a second time');
    for (const [path, reducedMotion] of [
      ['/?quality=low', 'reduce'],
      ['/?quality=low#skills', 'no-preference'],
    ] as const) {
      const other = await context.newPage();
      await hold(other);
      await other.emulateMedia({ reducedMotion });
      await other.goto(path, { waitUntil: 'domcontentloaded' });
      await none(other, `${path} ${reducedMotion}`);
    }
  });

  test('on a touch device it plays, but does not wait for the city', async ({
    browser,
    browserName,
  }) => {
    test.skip(browserName === 'firefox', 'Firefox has no phone emulation');
    const context = await browser.newContext({
      viewport: { width: 412, height: 839 },
      hasTouch: true,
      isMobile: true,
    });
    const page = await context.newPage();
    await page.addInitScript(() => {
      const times: number[] = ((window as Window & { opened?: number[] }).opened = []);
      const look = () => {
        // from when the app takes the gates over until they have gone; `data-opening` ends when they begin to part
        const due = times.length
          ? !document.getElementById('gates')
          : 'opening' in (document.documentElement?.dataset ?? {});
        if (due && times.length < 2) times.push(performance.now());
      };
      new MutationObserver(look).observe(document, {
        subtree: true,
        childList: true,
        attributes: true,
        attributeFilter: ['data-opening'],
      });
    });
    const release = await hold(page); // no city at all until the end of the test
    await page.goto('/?quality=phone', { waitUntil: 'domcontentloaded' });
    await expect
      .poll(() => page.evaluate(() => (window as Window & { opened?: number[] }).opened!.length))
      .toBe(2);
    const [from, to] = await page.evaluate(
      () => (window as Window & { opened?: number[] }).opened!,
    );
    expect(to! - from!).toBeGreaterThan(850); // it was seen
    expect(to! - from!).toBeLessThan(3000); // 1.1 s, and room for a slow test machine
    await expect(opening(page)).toHaveCount(0);
    await expect(page.locator('.ui')).toHaveClass(/is-ready/);
    await expect(state(page)).toHaveAttribute('data-city', 'loading');
    await expect(heading(page)).toBeVisible();
    release();
    await context.close();
  });
});

test('a lost graphics context leaves a readable page', { tag: '@once' }, async ({ page }) => {
  await page.goto('/?quality=low#projects');
  await expect(page.locator('#projects .project-plate')).toBeVisible({ timeout: 90_000 });
  await page.evaluate(() => {
    const canvas = document.querySelector<HTMLCanvasElement>('canvas.stage, .stage canvas')!;
    canvas.getContext('webgl2')!.getExtension('WEBGL_lose_context')!.loseContext();
  });
  await expect(state(page)).toHaveAttribute('data-city', 'flat');
  await expect(heading(page)).toBeVisible();
  // nothing stays where the scene last put it
  await expect(page.locator('#projects .cards')).toBeVisible();
  await expect(page.locator('#projects')).not.toHaveAttribute('style', /--spot/);
  await page.locator('#contact').scrollIntoViewIfNeeded();
  await expect(page.locator('#contact form')).toBeVisible();
});

test.describe('the wheel', () => {
  // At a quarter of the resolution the browser would tell the page of four turns for each. A small window is quick too.
  test.use({ everyPixel: true, viewport: { width: 480, height: 300 } });

  test('three small turns of the wheel fly to the next section, two do not', async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, 'a phone has no wheel');
    test.setTimeout(600_000); // 3.8 to 5.7 minutes on GitHub's runners, and on a slow one the flight was three quarters done at 6
    await page.goto('/?quality=low');
    await expect(page.locator('html')).toHaveAttribute('data-city', 'ready', { timeout: 60_000 });
    await page.mouse.move(240, 40); // off the cards
    // sent together: without a graphics card the page takes seconds over each, but they happen at once
    const turn = (n: number) =>
      Promise.all(Array.from({ length: n }, () => page.mouse.wheel(0, 100)));
    // How far the page is, in sections. Not to the px: on a slow machine a turn from before the flight can still
    // be applied after it, and leaves the page a little past the section's stop.
    const at = () =>
      page.evaluate(() => {
        const [first, second] = [...document.querySelectorAll('.scroll-space__stop')].map(
          (s) => s.getBoundingClientRect().top,
        );
        return -first! / (second! - first!);
      });
    await turn(2);
    await expect.poll(at, { timeout: 90_000 }).toBeGreaterThan(0.03); // both handled: the city leans that way. A CI runner took 23 s
    await page.waitForTimeout(1500); // longer than two turns may lie apart
    expect(await at()).toBeLessThan(0.25); // only as far as it was turned
    await turn(3);
    // the five turns alone come to less than a quarter of the way
    await expect.poll(at, { timeout: 480_000 }).toBeGreaterThan(0.9);
    expect(await at()).toBeLessThan(1.25); // one section, not two
    // the page moves with the flight, which takes minutes when it is drawn without a graphics card
  });
});

test('the projects card shows one project at work, and its numbers choose which', async ({
  context,
  isMobile,
}) => {
  test.skip(isMobile, "phones use the gallery's own buttons");
  const page = await context.newPage(); // the fixture's own waits for the city in goto
  await beenHere(page);
  await page.addInitScript(() => localStorage.setItem('neon-deck:theme', 'day'));
  await page.route(/\/Engine\.[^/]*\.js/, () => {}); // never answered: it has to work before the gallery is there
  await page.goto('/?quality=low', { waitUntil: 'domcontentloaded' });
  const card = page.locator('#projects');
  await expect(card.locator('.demo__title')).toHaveText('6-Layer ECU');
  await expect(card.locator('.card')).toHaveCount(0);
  await card
    .locator('.demo__key')
    .nth(2)
    .evaluate((el) => (el as HTMLElement).click()); // the section is still out of sight
  await expect(card.locator('.demo__title a')).toHaveAttribute(
    'href',
    '/projects/lap-analysis-toolchain',
  );
  await expect(card.locator('.demo__key').nth(2)).toHaveAttribute('aria-pressed', 'true');
});

test('with 3D off, neither the engine nor its textures are downloaded', async ({ page }) => {
  const asked: string[] = [];
  page.on('request', (r) => asked.push(r.url()));
  await page.goto('/?quality=off');
  await expect(state(page)).toHaveAttribute('data-city', 'flat');
  await page.waitForTimeout(500);
  expect(asked.filter((u) => /\/halcyon\/|\/Engine\./.test(u))).toEqual([]);
  expect(asked.some((u) => /\/stills\/hero-dusk-(wide|tall)\.webp/.test(u))).toBe(true); // tall on phones
  // and the picture goes along with the reader
  await page.locator('#skills').scrollIntoViewIfNeeded();
  await expect.poll(() => asked.some((u) => /\/stills\/skills-dusk-/.test(u))).toBe(true);
  expect(asked.filter((u) => /\/stills\/\w+-(day|night)-/.test(u))).toEqual([]); // dusk is the default (ADR-134)
});

test.describe('on a touch device', () => {
  test.use({
    viewport: { width: 412, height: 839 },
    hasTouch: true,
    isMobile: true,
    contextOptions: { reducedMotion: 'reduce' },
  });

  test(
    'the page is usable over a still while the city is built, without the heavy files',
    { tag: '@once' },
    async ({ context }) => {
      const page = await context.newPage(); // the fixture's own waits for the city in goto
      await beenHere(page);
      const asked: string[] = [];
      page.on('request', (r) => asked.push(r.url()));
      // The engine waits until this test has looked round: the build is quick on a computer with a graphics card.
      let release = () => {};
      const held = new Promise<void>((r) => (release = r));
      await page.route(/\/Engine\.[^/]*\.js/, async (route) => {
        await held;
        await route.continue();
      });
      const errors = trackErrors(page);
      await page.goto('/?quality=phone');

      await expect(page.locator('.ui')).toHaveClass(/is-ready/);
      await expect(page.locator('.opening')).toHaveCount(0);
      await expect(heading(page)).toBeVisible();
      await expect(state(page)).toHaveAttribute('data-city', 'loading');
      await expect(page.locator('.stage')).toHaveCSS('opacity', '0');
      await page.evaluate(() => {
        const stop = document.querySelectorAll('.scroll-space__stop')[2]!;
        scrollTo(0, stop.getBoundingClientRect().top + scrollY);
      });
      await expect(page.locator('#projects')).toHaveAttribute('data-on', 'true');
      await expect(state(page)).toHaveAttribute('data-city', 'loading');

      release();
      await expect(state(page)).toHaveAttribute('data-city', 'ready', { timeout: CITY_TEST });
      await expect(page.locator('.stage')).toHaveCSS('opacity', '1');
      await expect(page.locator('#projects')).toHaveAttribute('data-on', 'true');
      // flying and photographing are for a computer, for now: no buttons, and no keys
      await expect(page.locator('.hud')).toHaveCount(1);
      await expect(
        page.getByRole('button', { name: /^(Fly the city|Photo)$/, includeHidden: true }),
      ).toHaveCount(0);
      await page.keyboard.press('f');
      await page.keyboard.press('p');
      await drawn(page);
      await expect(state(page)).toHaveAttribute('data-play', 'scroll');
      expect(asked.filter((u) => /\/halcyon\/tex\/scans-(512|1024)/.test(u))).toEqual([]);
      expect(asked.some((u) => u.includes('/stills/hero-dusk-tall.webp'))).toBe(true);
      expect(errors).toEqual([]);
    },
  );

  test(
    'one quick swipe up goes to the next section, and stays there',
    { tag: '@once' },
    async ({ page }) => {
      await page.goto('/?quality=phone');
      await expect(state(page)).toHaveAttribute('data-city', 'ready', { timeout: CITY_TEST });
      await expect(page.locator('#hero')).toHaveAttribute('data-on', 'true');
      // Real touches: the browser scrolls and coasts by itself, which is what used to bring the page back.
      const finger = await page.context().newCDPSession(page);
      const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', y?: number) =>
        finger.send('Input.dispatchTouchEvent', {
          type,
          touchPoints: y === undefined ? [] : [{ x: 200, y }],
        });
      await touch('touchStart', 650);
      for (let y = 600; y >= 350; y -= 50) await touch('touchMove', y);
      await touch('touchEnd');
      await expect(page.locator('#about')).toHaveAttribute('data-on', 'true');
      await page.waitForTimeout(2500);
      await expect(page.locator('#about')).toHaveAttribute('data-on', 'true');
    },
  );
});
