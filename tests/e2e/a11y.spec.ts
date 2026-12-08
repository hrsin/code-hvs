/**
 * axe-core (WCAG 2.0/2.1 A + AA rules) over every public route and the interactive states a
 * visitor can reach: mobile menu open, form errors, filter empty state, constellation open,
 * lab modal and the AI terminal with the flag on (phase 10 T2, ADR-042).
 * Serious and critical violations fail the test; minor and moderate ones are attached as
 * annotations so they stay visible without blocking.
 */
import AxeBuilder from '@axe-core/playwright';
import { test, expect, type Page } from './fixtures';
import { addLabSession, dropsSecureCookies, NO_SECURE_COOKIES_ON_HTTP } from './lab';

const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];
const PUBLIC = [
  '/',
  '/projects',
  '/projects/six-layer-ecu',
  '/projects/verse-job-tracker',
  '/experience',
  '/skills',
  '/contact',
  '/lab/login',
  '/this-route-does-not-exist',
];

async function audit(page: Page, label: string, include?: string) {
  // Fades sample half-opaque colors (a modal mid-fade reads as 2.6:1), so wait for every finite
  // CSS animation/transition to finish; endless ones (scanlines, pulses) are ignored.
  await page.waitForFunction(() =>
    document
      .getAnimations()
      .every((a) => a.playState !== 'running' || a.effect?.getTiming().iterations === Infinity),
  );
  let builder = new AxeBuilder({ page }).withTags(TAGS);
  if (include) builder = builder.include(include);
  const { violations } = await builder.analyze();
  const blocking = violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
  for (const v of violations.filter((x) => !blocking.includes(x))) {
    test.info().annotations.push({
      type: `axe ${v.impact}`,
      description: `${label}: ${v.id} (${v.nodes.length})`,
    });
  }
  const report = blocking.map(
    (v) =>
      `${v.impact} ${v.id}: ${v.help}\n` +
      v.nodes.map((n) => `  ${n.target.join(' ')}: ${n.failureSummary ?? ''}`).join('\n'),
  );
  expect(report, `${label}\n${report.join('\n')}`).toEqual([]);
}

for (const path of PUBLIC) {
  test(`axe: ${path}`, async ({ page }) => {
    await page.goto(path);
    await audit(page, path);
  });
}

test('axe: 360px with the mobile menu open', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await page.goto('/');
  await page.getByRole('button', { name: 'Open menu' }).click();
  await expect(page.locator('[data-nav-menu]')).not.toHaveAttribute('inert', '');
  await audit(page, 'menu open');
});

test('axe: contact form showing errors', async ({ page }) => {
  await page.goto('/contact');
  await page.getByRole('button', { name: /send/i }).click();
  await expect(page.locator('[aria-invalid="true"]').first()).toBeVisible();
  await audit(page, 'form errors');
});

test('axe: projects filter empty state', async ({ page }) => {
  await page.goto('/projects?c=nothing-here');
  await audit(page, 'filter empty');
});

test('axe: skills constellation open', async ({ page }) => {
  await page.goto('/skills');
  await page.locator('[data-constellation-toggle]').click();
  await expect(page.locator('[data-constellation-panel]')).toBeVisible();
  await audit(page, 'constellation');
});

test('the gate is live: a planted unlabelled image fails it', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => {
    const img = document.createElement('img');
    img.src = '/favicon.svg';
    document.querySelector('main')!.append(img);
  });
  const { violations } = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  expect(violations.map((v) => v.id)).toContain('image-alt');
});

test.describe('with the 3D scene on', () => {
  test.use({ sceneQuality: 'auto' });

  test('axe: / (canvas, tooltip layer and scene mirror present)', async ({ page }) => {
    await page.goto('/');
    await audit(page, 'scene on');
  });
});

test.describe('lab states (owner session)', () => {
  test.use({ labSession: true });
  test.skip(dropsSecureCookies, NO_SECURE_COOKIES_ON_HTTP);

  test('axe: /lab/ui with the modal open', async ({ page }) => {
    await page.goto('/lab/ui');
    await page.getByTestId('open-modal').click();
    await expect(page.locator('#lab-modal')).toBeVisible();
    await audit(page, 'modal open', '#lab-modal');
  });

  test('axe: AI terminal open (aiChat previewed)', async ({ page, context, baseURL }) => {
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
    // Two scoped audits, not one whole-page audit after the answer: on Firefox, axe walking the
    // whole page after an answer crashes the page (ADR-052). The page outside the panel is the
    // same before and after an answer, so the closed audit covers it, and the answered panel is
    // audited on its own.
    await page.goto('/lab');
    await audit(page, 'lab, terminal closed');
    // A fresh document for the terminal: on Firefox, typing into the input after a whole-page axe
    // pass crashes the page, even before any answer (phase 11 CI; bisected locally).
    await page.reload();
    await page.getByRole('button', { name: /Ask my portfolio/ }).click();
    const input = page.getByLabel('Your question');
    await input.fill('Tell me about the ECU');
    await input.press('Enter');
    await expect(page.getByRole('log')).toHaveAttribute('aria-busy', 'false', { timeout: 10_000 });
    await expect(page.locator('[data-ai-msg="assistant"] a').first()).toBeVisible();
    await audit(page, 'ai terminal answered', '#ai-term-panel');
  });
});
