/**
 * "Nothing hidden, offset or duplicated" (phase 10 T4): the state every abuse case must end in.
 * Waits for the page to settle, then checks the whole document, scrolling through it so every
 * scroll-triggered reveal gets its chance to run.
 */
import { expect, type Page } from '@playwright/test';

export interface Expected {
  path: string;
  h1: string | RegExp;
}

/** Console errors and uncaught exceptions for the whole test. */
export function trackErrors(page: Page): string[] {
  const out: string[] = [];
  page.on('console', (m) => m.type() === 'error' && out.push(m.text()));
  page.on('pageerror', (e) => out.push(String(e)));
  return out;
}

export async function expectIntact(page: Page, expected: Expected): Promise<void> {
  await expect.poll(() => new URL(page.url()).pathname, { timeout: 15_000 }).toBe(expected.path);
  const overlay = page.locator('[data-transition-overlay]');
  await expect(overlay).toBeHidden({ timeout: 10_000 });
  await expect(page.locator('[data-loader]')).toHaveCount(0, { timeout: 10_000 });

  // Duplicated: one of each landmark and persisted shell part.
  for (const [selector, count] of [
    ['main', 1],
    ['h1', 1],
    ['#site-header', 1],
    ['[data-scene-root]', 1],
    ['[data-toast-region]', 1],
    ['[data-transition-overlay]', 1],
  ] as const)
    await expect(page.locator(selector), selector).toHaveCount(count);
  // The accessible name: the hero h1 pairs visually-hidden text with an aria-hidden scramble copy.
  await expect(page.locator('h1')).toHaveAccessibleName(expected.h1);

  // Leftover state: busy flags, scroll lock, an open menu.
  const state = await page.evaluate(() => ({
    busy: document.querySelector('[aria-busy="true"]:not([role="log"])')?.tagName ?? null,
    locked: document.documentElement.hasAttribute('data-scroll-lock'),
    menuOpen: document.querySelector('#site-header')?.getAttribute('data-menu-open'),
  }));
  expect(state).toEqual({ busy: null, locked: false, menuOpen: 'false' });

  // Offset / hidden at rest: main and its ancestors fully opaque and untransformed.
  await expect
    .poll(() =>
      page.evaluate(() => {
        const bad: string[] = [];
        for (let el: Element | null = document.querySelector('main'); el; el = el.parentElement) {
          const cs = getComputedStyle(el);
          if (Number(cs.opacity) < 1) bad.push(`${el.tagName} opacity ${cs.opacity}`);
          if (cs.transform !== 'none') bad.push(`${el.tagName} transform ${cs.transform}`);
          if (cs.translate !== 'none') bad.push(`${el.tagName} translate ${cs.translate}`);
          if (cs.visibility !== 'visible') bad.push(`${el.tagName} ${cs.visibility}`);
        }
        const main = document.querySelector('main')!.getBoundingClientRect();
        if (Math.abs(main.left) > 1) bad.push(`main shifted ${main.left}px`);
        return bad;
      }),
    )
    .toEqual([]);

  // Hidden content: walk the page top to bottom so reveals fire, then nothing may stay hidden
  // (polled: each pass brings the next still-hidden reveal into view).
  await page.evaluate(async () => {
    const step = Math.max(200, innerHeight * 0.6);
    for (let y = 0; y <= document.documentElement.scrollHeight; y += step) {
      window.scrollTo({ top: y, behavior: 'instant' });
      await new Promise((r) => setTimeout(r, 60));
    }
  });
  await expect
    .poll(
      () =>
        page.evaluate(() => {
          // A reveal the walk jumped past (WebKit's observer can miss 60 ms jumps) must still
          // appear once it is actually on screen: bring each one into view, as a reader would.
          const stuck = document.querySelector<HTMLElement>('main [data-reveal="hidden"]');
          // A card in the pinned horizontal strip is moved by a transform, so scrollIntoView
          // can't reach it; focusing its link makes the strip bring it in (as for a keyboard user).
          const inStrip = stuck?.closest('[data-hscroll="on"]');
          const link = inStrip ? stuck!.querySelector<HTMLElement>('a, button') : null;
          if (link) link.focus();
          else stuck?.scrollIntoView({ block: 'center', behavior: 'instant' });
          const out: string[] = [];
          for (const el of document.querySelectorAll<HTMLElement>('main *')) {
            if (el.closest('[aria-hidden="true"], [hidden], .visually-hidden, [inert]')) continue;
            if (
              !el.childNodes.length ||
              ![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim())
            )
              continue;
            let opacity = 1;
            for (let p: HTMLElement | null = el; p && p.tagName !== 'MAIN'; p = p.parentElement)
              opacity *= Number(getComputedStyle(p).opacity);
            if (opacity < 0.99 || getComputedStyle(el).visibility === 'hidden')
              out.push(
                `${el.tagName}.${el.className}: "${el.textContent!.trim().slice(0, 30)}" opacity ${opacity.toFixed(2)}`,
              );
          }
          return out.slice(0, 5);
        }),
      { timeout: 10_000 },
    )
    .toEqual([]);
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
}
