/**
 * TEMPORARY (phase 10 T8f): Firefox diagnostics the sandbox here cannot run. The owner runs
 *   $env:DEBUG_T8F='1'; npx playwright test zz-debug-firefox --project=firefox --reporter=line --workers=1
 * and pastes the lines starting with "DBG". Skipped unless DEBUG_T8F is set, so suites never run
 * it. Delete this file once T8f closes.
 */
import AxeBuilder from '@axe-core/playwright';
import { loaderGone, test, type Page } from './fixtures';
import { addLabSession, dropsSecureCookies, NO_SECURE_COOKIES_ON_HTTP } from './lab';

test.skip(!process.env.DEBUG_T8F, 'T8f diagnostics: set DEBUG_T8F=1 to run');

const log = (...a: unknown[]) => console.log('DBG', ...a);

/** Window-capture input, default-prevented state after bubbling, router events, URL changes. */
async function instrument(page: Page) {
  page.on('console', (m) => {
    if (m.text().startsWith('[t8f]')) log(m.text());
  });
  page.on('pageerror', (e) => log('pageerror', e.message));
  page.on('framenavigated', (f) => {
    if (f === page.mainFrame()) log('framenavigated', f.url());
  });
  await page.addInitScript(() => {
    const t0 = performance.now();
    const at = () => `${Math.round(performance.now() - t0)}ms`;
    const desc = (n: EventTarget | null) => {
      if (!(n instanceof Element)) return String(n);
      const cls = typeof n.className === 'string' ? n.className.split(' ')[0] : '';
      return `${n.tagName.toLowerCase()}${n.id ? '#' + n.id : ''}${cls ? '.' + cls : ''}`;
    };
    for (const type of ['pointerdown', 'pointerup', 'click']) {
      addEventListener(
        type,
        (e) => console.log(`[t8f] ${at()} ${type} capture target=${desc(e.target)} y=${scrollY}`),
        true,
      );
      addEventListener(type, (e) =>
        console.log(`[t8f] ${at()} ${type} bubble defaultPrevented=${e.defaultPrevented}`),
      );
    }
    for (const type of [
      'astro:before-preparation',
      'astro:after-preparation',
      'astro:before-swap',
      'astro:after-swap',
      'astro:page-load',
    ])
      document.addEventListener(type, () => console.log(`[t8f] ${at()} ${type} ${location.href}`));
    const push = history.pushState.bind(history);
    history.pushState = (...args) => {
      console.log(`[t8f] ${at()} pushState ${String(args[2])}`);
      push(...args);
    };
  });
}

test('landing → /experience#bms click path', async ({ page }) => {
  test.setTimeout(60_000);
  await instrument(page);
  await page.goto('/');
  const link = page.locator('#experience').getByRole('link', {
    name: 'Details: Senior BMS Firmware Engineer',
  });
  await link.scrollIntoViewIfNeeded();
  const probe = await link.evaluate((a) => {
    const r = a.getBoundingClientRect();
    const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    const vt = 'startViewTransition' in document;
    return `box=${Math.round(r.left)},${Math.round(r.top)} ${Math.round(r.width)}x${Math.round(r.height)} hit=${hit?.tagName}.${hit?.className} sameAsLink=${hit === a || a.contains(hit)} href=${a.getAttribute('href')} startViewTransition=${vt} scrollY=${scrollY}`;
  });
  log('before click', probe);
  await link.click();
  for (let i = 0; i < 10; i++) {
    await page.waitForTimeout(500);
    log(`t+${(i + 1) * 500}ms url=${page.url()} y=${await page.evaluate(() => scrollY)}`);
    if (page.url().includes('/experience')) break;
  }
});

test.describe('lab AI terminal axe crash', () => {
  test.use({ labSession: true });
  test.skip(dropsSecureCookies, NO_SECURE_COOKIES_ON_HTTP);

  // Round 1: color-contrast alone passed; "all but color-contrast" crashed.
  // Round 2: one rule per run crashed on the third run (aria-allowed-attr), about as many axe
  // runs in as round 1. Round 3 tells "that rule" from "build-up over time", and the terminal
  // from the rest of /lab. Each case gets a fresh page, so a crash ends only that case.
  test('which case crashes', async ({ context, baseURL }) => {
    test.setTimeout(240_000);
    await addLabSession(context, baseURL!);
    await context.addCookies([
      {
        name: 'lab_flags',
        value: 'aiChat:1',
        domain: new URL(baseURL!).hostname,
        path: '/lab',
        httpOnly: true,
        secure: true,
        sameSite: 'Lax',
      },
    ]);
    await context.addInitScript(() => {
      sessionStorage.setItem('hvs:booted', '1');
      localStorage.setItem('hvs:quality', 'off');
    });

    type Terminal = 'closed' | 'open' | 'answered';
    const run = async (
      name: string,
      terminal: Terminal,
      make: (p: Page) => AxeBuilder,
      tweak?: () => void,
    ) => {
      const page = await context.newPage();
      const t0 = Date.now();
      let crashed = false;
      page.on('crash', () => {
        crashed = true;
        log(`  ${name}: PAGE CRASH at ${Date.now() - t0}ms`);
      });
      try {
        await page.goto('/lab');
        await loaderGone(page);
        if (terminal !== 'closed') {
          await page.getByRole('button', { name: /Ask my portfolio/ }).click();
          if (terminal === 'answered') {
            const input = page.getByLabel('Your question');
            await input.fill('Tell me about the ECU');
            await input.press('Enter');
            await page.getByRole('log').and(page.locator('[aria-busy="false"]')).waitFor();
          }
        }
        if (tweak) await page.evaluate(tweak);
        log(`case start: ${name} (terminal ${terminal}) at ${Date.now() - t0}ms`);
        const { violations } = await make(page).analyze();
        log(`case done: ${name} at ${Date.now() - t0}ms, violations ${violations.length}`);
      } catch (e) {
        log(
          `case threw: ${name}${crashed ? ' (crash)' : ''}:`,
          (e as Error).message.split('\n')[0],
        );
      } finally {
        await page.close().catch(() => {});
      }
    };

    const rule = (p: Page) => new AxeBuilder({ page: p }).withRules(['aria-allowed-attr']);
    // Round 3 (owner, Firefox): crashes only with the terminal answered and axe looking at the
    // whole page (A) or all but the panel (F); panel only (E), open but unanswered (D) and
    // closed (B, C) pass. The DOM outside the panel is the same before and after an answer.
    // Round 4: undo one thing the answer changed, then rerun A.
    await run('A again (control)', 'answered', rule);
    await run('G log scrolled back to top', 'answered', rule, () => {
      document.querySelector<HTMLElement>('[data-ai-log]')!.scrollTop = 0;
    });
    await run('H log not a scroll container', 'answered', rule, () => {
      document.querySelector<HTMLElement>('[data-ai-log]')!.style.overflow = 'visible';
    });
    await run('I answer links turned into text', 'answered', rule, () => {
      document
        .querySelectorAll('[data-ai-log] a')
        .forEach((a) => a.replaceWith(document.createTextNode(a.textContent ?? '')));
    });
    await run('J answer messages removed', 'answered', rule, () => {
      document.querySelectorAll('[data-ai-msg]').forEach((m) => m.remove());
    });
    await run('K input blurred', 'answered', rule, () => {
      (document.activeElement as HTMLElement | null)?.blur();
    });
    await run('L input value cleared', 'answered', rule, () => {
      document.querySelector<HTMLInputElement>('[data-ai-input]')!.value = '';
    });
  });
});
