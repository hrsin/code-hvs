/**
 * TEMPORARY (phase 10 T8f): Firefox diagnostics the sandbox here cannot run. The owner runs
 *   $env:DEBUG_T8F='1'; npx playwright test zz-debug-firefox --project=firefox --reporter=line --workers=1
 * and pastes the lines starting with "DBG". Skipped unless DEBUG_T8F is set, so suites never run
 * it. Delete this file once T8f closes.
 */
import AxeBuilder from '@axe-core/playwright';
import { test, type Page } from './fixtures';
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

test.describe('lab AI terminal axe, split by rule', () => {
  test.use({ labSession: true });
  test.skip(dropsSecureCookies, NO_SECURE_COOKIES_ON_HTTP);

  test('which axe rule crashes', async ({ page, context, baseURL }) => {
    test.setTimeout(120_000);
    page.on('crash', () => log('PAGE CRASH'));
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
    await page.goto('/lab');
    await page.getByRole('button', { name: /Ask my portfolio/ }).click();
    const input = page.getByLabel('Your question');
    await input.fill('Tell me about the ECU');
    await input.press('Enter');
    await page.getByRole('log').and(page.locator('[aria-busy="false"]')).waitFor();
    log('terminal answered');
    // Round 1 (owner, Firefox): color-contrast alone passed; "all but color-contrast" crashed.
    // Round 2: one rule per run, in axe's order, to name the rule that crashes the page.
    await new AxeBuilder({ page }).withRules(['color-contrast']).analyze(); // injects axe
    const rules = await page.evaluate(() =>
      // reason: axe is a page global injected by AxeBuilder, untyped here
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      ((window as any).axe.getRules() as { ruleId: string }[])
        .map((r) => r.ruleId)
        .filter((id) => id !== 'color-contrast'),
    );
    log('rules to try:', rules.length);
    for (const rule of rules) {
      log('axe rule start:', rule);
      try {
        const { violations } = await new AxeBuilder({ page }).withRules([rule]).analyze();
        log(
          'axe rule done:',
          rule,
          violations.length ? `(${violations[0]!.nodes.length} nodes)` : '',
        );
      } catch (e) {
        log('axe rule threw:', rule, (e as Error).message.split('\n')[0]);
        break;
      }
    }
  });
});
