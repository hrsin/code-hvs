/**
 * /contact (phase 08 T6), against the real `/api/contact` (served from the Vercel build by
 * `npm run preview`, console provider via CONTACT_PROVIDER): inline errors, a sent message,
 * the honeypot's quiet "success", the fallback mailto, the API's typed errors, the no-JS
 * mailto, and AA contrast over the scene. Each test claims its own client address, so the
 * per-client rate limit (5 per 10 minutes) never couples tests.
 */
import { test as plain } from '@playwright/test';
import { expect, test } from './fixtures';
import { measureContrast } from './helpers/contrast';
import type { Page } from '@playwright/test';

const EMAIL = 'code.hvs@gmail.com';
/** A random private address: a fresh rate-limit bucket per test, across workers and reruns. */
const randomClient = () =>
  `10.${[0, 0, 0].map(() => Math.floor(Math.random() * 254) + 1).join('.')}`;
const asNewClient = (page: Page) => page.setExtraHTTPHeaders({ 'x-forwarded-for': randomClient() });

async function fill(page: Page, overrides: Partial<Record<string, string>> = {}) {
  await page.getByLabel('Name').fill(overrides.name ?? 'Ada Lovelace');
  await page.locator('#contact-email-field').fill(overrides.email ?? 'ada@example.test');
  await page.getByLabel('What is it about?').selectOption(overrides.subject ?? 'collaboration');
  await page.getByLabel('Message').fill(overrides.message ?? 'Hello! Long enough message text.');
}

/** The API treats a form sent faster than a person types as a bot; wait past that. */
const pastBotWindow = (page: Page) => page.waitForTimeout(3200);

test.beforeEach(async ({ page }) => {
  await asNewClient(page);
});

test('an invalid submit shows inline errors and focuses the first one', async ({ page }) => {
  await page.goto('/contact');
  const status = page.getByRole('status').filter({ hasText: /./ });
  await page.getByRole('button', { name: 'Send message' }).click();
  for (const label of ['Name', 'What is it about?', 'Message']) {
    await expect(page.getByLabel(label)).toHaveAttribute('aria-invalid', 'true');
  }
  await expect(page.locator('#contact-email-field')).toHaveAttribute('aria-invalid', 'true');
  await expect(page.getByLabel('Name')).toBeFocused();
  await expect(page.locator('#contact-name-error')).toHaveText(/at least 2 characters/);
  await expect(status).toHaveText('Please fix the highlighted fields.');

  // Fixing a field clears its error as you type (it has been checked once).
  await page.getByLabel('Name').fill('Ada');
  await expect(page.getByLabel('Name')).not.toHaveAttribute('aria-invalid');
  await expect(page.locator('#contact-name-error')).toBeHidden();
});

test('a field is checked when it loses focus, not while typing the first time', async ({
  page,
}) => {
  await page.goto('/contact');
  const email = page.locator('#contact-email-field');
  await email.fill('not-an-email');
  await expect(email).not.toHaveAttribute('aria-invalid');
  await email.blur();
  await expect(email).toHaveAttribute('aria-invalid', 'true');
  await expect(email).toHaveAttribute('aria-describedby', /contact-email-field-error/);
  await email.fill('ada@example.test');
  await expect(email).not.toHaveAttribute('aria-invalid');
});

test('a valid message is sent (console provider) and the form resets', async ({ page }) => {
  test.slow();
  const sent = page.waitForResponse('**/api/contact');
  await page.goto('/contact');
  await fill(page);
  await pastBotWindow(page);
  const button = page.getByRole('button', { name: 'Send message' });
  await button.click();
  const res = await sent;
  expect(res.status()).toBe(200);
  expect(await res.json()).toEqual({ ok: true });
  await expect(page.getByRole('status').filter({ hasText: /./ })).toHaveText(/Message sent/);
  await expect(button).toHaveAttribute('data-state', 'success');
  await expect(button).not.toHaveAttribute('aria-busy');
  await expect(page.getByLabel('Name')).toHaveValue('');
  await expect(page.locator('[data-contact-fallback-wrap]')).toBeHidden();
});

test('a filled honeypot is answered with a quiet success', async ({ page }) => {
  test.slow();
  await page.goto('/contact');
  // People never see this field; a bot fills it.
  await expect(page.locator('#contact-website')).toHaveAttribute('tabindex', '-1');
  await page.locator('#contact-website').fill('http://spam.example');
  await fill(page);
  await pastBotWindow(page);
  const sent = page.waitForResponse('**/api/contact');
  await page.getByRole('button', { name: 'Send message' }).click();
  const res = await sent;
  expect(res.status()).toBe(200);
  expect(await res.json()).toEqual({ ok: true });
  await expect(page.getByRole('status').filter({ hasText: /./ })).toHaveText(/Message sent/);
});

test('a failure shows the error and a mailto carrying the message', async ({ page }) => {
  await page.route('**/api/contact', (route) =>
    route.fulfill({
      status: 503,
      contentType: 'application/json',
      body: JSON.stringify({ ok: false, error: 'unavailable', mailto: `mailto:${EMAIL}` }),
    }),
  );
  await page.goto('/contact');
  await fill(page, { subject: 'job', message: 'Would you like to talk about a role?' });
  await page.getByRole('button', { name: 'Send message' }).click();
  await expect(page.getByRole('status').filter({ hasText: /./ })).toHaveText(/offline/);
  await expect(page.getByRole('button', { name: 'Send message' })).toHaveAttribute(
    'data-state',
    'error',
  );
  const link = page.getByRole('link', { name: `Email ${EMAIL} instead` });
  await expect(link).toBeVisible();
  const href = (await link.getAttribute('href'))!;
  expect(href).toMatch(new RegExp(`^mailto:${EMAIL}\\?subject=Job%20opportunity`));
  expect(decodeURIComponent(href)).toContain('Would you like to talk about a role?');
  await expect(page.getByLabel('Message')).toHaveValue('Would you like to talk about a role?');
});

test('the API answers typed JSON errors and leaks nothing', async ({ request }) => {
  const headers = { 'x-forwarded-for': randomClient() };
  const bad = await request.post('/api/contact', { data: 'nope{', headers });
  expect(bad.status()).toBe(400);
  expect(await bad.json()).toEqual({ ok: false, error: 'bad_request', mailto: `mailto:${EMAIL}` });

  const invalid = await request.post('/api/contact', {
    headers,
    data: {
      name: 'A',
      email: 'x',
      subject: 'nope',
      message: 'short',
      website: '',
      elapsedMs: 9000,
    },
  });
  expect(invalid.status()).toBe(422);
  const body = await invalid.json();
  expect(body.error).toBe('invalid');
  expect(Object.keys(body.fields).sort()).toEqual(['email', 'message', 'name', 'subject']);
  expect(invalid.headers()['cache-control']).toBe('no-store');
  expect(JSON.stringify(body)).not.toMatch(/resend|api[_-]?key|re_/i);
});

test('the side panel: email with copy, socials, resume; no phone unless opted in', async ({
  page,
}) => {
  await page.goto('/contact');
  const panel = page.getByRole('complementary', { name: 'Direct lines' });
  await expect(panel.getByRole('link', { name: EMAIL })).toHaveAttribute('href', `mailto:${EMAIL}`);
  await expect(panel.getByRole('button', { name: 'Copy email' })).toBeVisible();
  await expect(panel.getByRole('link', { name: /GitHub/ })).toBeVisible();
  await expect(panel.getByRole('link', { name: /LinkedIn/ })).toBeVisible();
  await expect(panel.getByRole('link', { name: /Resume/ })).toHaveAttribute('download', '');
  await expect(panel.locator('a[href^="tel:"]')).toHaveCount(0); // showPhone is false
});

plain.describe('without JavaScript', () => {
  plain.use({ javaScriptEnabled: false });
  plain('the form is replaced by a mailto; copy is not offered', async ({ page }) => {
    await page.goto('/contact');
    await expect(page.getByRole('form', { name: 'Contact form' })).toBeHidden();
    await expect(page.getByText('The form needs JavaScript.')).toBeVisible();
    await expect(page.locator('.contact-form__nojs a')).toHaveAttribute('href', `mailto:${EMAIL}`);
    await expect(page.getByRole('button', { name: 'Copy email' })).toBeHidden();
  });
});

test.describe('contrast over the scene', () => {
  test.use({ sceneQuality: 'auto' });

  for (const viewport of [
    { width: 1440, height: 900 },
    { width: 390, height: 844 },
  ]) {
    test(`every text run meets AA at ${viewport.width}px, errors showing`, async ({ page }) => {
      test.slow();
      await page.setViewportSize(viewport);
      await page.goto('/contact');
      // Submit from the keyboard: a mouse parked over the scene would raise a billboard's hover
      // label over the text as the page scrolls under it (pointer UI, not a contrast defect).
      const send = page.getByRole('button', { name: 'Send message' });
      await send.focus();
      await send.press('Enter'); // errors + status
      const height = await page.evaluate(() => document.documentElement.scrollHeight);
      const failures: string[] = [];
      let measured = 0;
      for (let y = 0; y < height; y += viewport.height * 0.8) {
        await page.evaluate((to) => window.scrollTo({ top: to, behavior: 'instant' }), y);
        await page.waitForTimeout(1200);
        const runs = await measureContrast(page, '#main');
        measured += runs.length;
        for (const r of runs) {
          if (r.ratio < r.required) failures.push(`${y | 0}: ${r.text} ${r.ratio.toFixed(2)}`);
        }
      }
      expect(measured).toBeGreaterThan(15);
      expect(failures).toEqual([]);
    });
  }
});
