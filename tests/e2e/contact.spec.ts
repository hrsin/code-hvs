/**
 * /contact (phase 08 T6), against the real `/api/contact` (served from the Vercel build by
 * `npm run preview`, console provider via CONTACT_PROVIDER): inline errors, a sent message,
 * the honeypot's quiet "success", the fallback mailto and the API's typed errors. Each test claims its own client address, so the
 * per-client rate limit (5 per 10 minutes) never couples tests.
 */
import { expect, test } from './fixtures';
import type { Page } from '@playwright/test';

const EMAIL = 'code.hvs@gmail.com';
/** A random private address: a fresh rate-limit bucket per test, across workers and reruns. */
const randomClient = () =>
  `10.${[0, 0, 0].map(() => Math.floor(Math.random() * 254) + 1).join('.')}`;
const asNewClient = (page: Page) => page.setExtraHTTPHeaders({ 'x-forwarded-for': randomClient() });

async function fill(page: Page, overrides: Partial<Record<string, string>> = {}) {
  const f = form(page);
  await f.getByLabel('Name').fill(overrides.name ?? 'Ada Lovelace');
  await f.getByLabel('Email').fill(overrides.email ?? 'ada@example.test');
  await f.getByLabel('About').selectOption(overrides.subject ?? 'collaboration');
  await f.getByLabel('Message').fill(overrides.message ?? 'Hello! Long enough message text.');
}

/** The form on /contact: the city's own, behind it, is inert but still there. */
const form = (page: Page) => page.locator('.about form');

/** The API treats a form sent faster than a person types as a bot; wait past that. */
const pastBotWindow = (page: Page) => page.waitForTimeout(3200);

test.beforeEach(async ({ page }) => {
  await asNewClient(page);
});

test('an invalid submit shows inline errors and focuses the first one', async ({ page }) => {
  await page.goto('/contact');
  const status = form(page).getByRole('status').filter({ hasText: /./ });
  await form(page)
    .getByRole('button', { name: /transmit/i })
    .click();
  for (const label of ['Name', 'About', 'Message']) {
    await expect(form(page).getByLabel(label, { exact: true })).toHaveAttribute(
      'aria-invalid',
      'true',
    );
  }
  await expect(form(page).getByLabel('Email')).toHaveAttribute('aria-invalid', 'true');
  await expect(form(page).getByLabel('Name')).toBeFocused();
  await expect(form(page).locator('.field__error').first()).toHaveText(/at least 2 characters/);
  await expect(status).toHaveText('Please fix the highlighted fields.');

  // Fixing a field clears its error as you type (it has been checked once).
  await form(page).getByLabel('Name').fill('Ada');
  await expect(form(page).getByLabel('Name')).not.toHaveAttribute('aria-invalid');
  await expect(form(page).getByText(/at least 2 characters/)).toHaveCount(0);
});

test('a field is checked when it loses focus, not while typing the first time', async ({
  page,
}) => {
  await page.goto('/contact');
  const email = form(page).getByLabel('Email');
  await email.fill('not-an-email');
  await expect(email).not.toHaveAttribute('aria-invalid');
  await email.blur();
  await expect(email).toHaveAttribute('aria-invalid', 'true');
  await expect(email).toHaveAttribute('aria-describedby', /-email-error$/);
  await email.fill('ada@example.test');
  await expect(email).not.toHaveAttribute('aria-invalid');
});

test('a visitor who is in a field before the page has settled stays there', async ({ page }) => {
  // The moment the form is in the page: ahead of what the page does once it is drawn.
  await page.addInitScript(() => {
    new MutationObserver((_, watch) => {
      const name = document.querySelector<HTMLInputElement>('#city .about form [name="name"]');
      if (!name) return;
      watch.disconnect();
      name.focus();
    }).observe(document, { childList: true, subtree: true });
  });
  await page.goto('/contact');
  const name = form(page).getByLabel('Name');
  await expect(name).toBeVisible();
  await page.waitForTimeout(500);
  await expect(name).toBeFocused();
  await page.keyboard.type('Ada');
  await expect(name).toHaveValue('Ada');
});

test('a valid message is sent (console provider) and the form resets', async ({ page }) => {
  test.slow();
  const sent = page.waitForResponse('**/api/contact');
  await page.goto('/contact');
  await fill(page);
  await pastBotWindow(page);
  await form(page)
    .getByRole('button', { name: /transmit/i })
    .click();
  const res = await sent;
  expect(res.status()).toBe(200);
  expect(await res.json()).toEqual({ ok: true });
  await expect(form(page).getByRole('status').filter({ hasText: /./ })).toHaveText(/Message sent/);
  await expect(form(page).getByLabel('Name')).toHaveValue('');
  await expect(form(page).getByRole('link', { name: 'Email it instead' })).toHaveCount(0);
});

test('a filled honeypot is answered with a quiet success', async ({ page }) => {
  test.slow();
  await page.goto('/contact');
  // People never see this field; a bot fills it.
  await expect(form(page).locator('input[name="website"]')).toHaveAttribute('tabindex', '-1');
  await form(page).locator('input[name="website"]').fill('http://spam.example');
  await fill(page);
  await pastBotWindow(page);
  const sent = page.waitForResponse('**/api/contact');
  await form(page)
    .getByRole('button', { name: /transmit/i })
    .click();
  const res = await sent;
  expect(res.status()).toBe(200);
  expect(await res.json()).toEqual({ ok: true });
  await expect(form(page).getByRole('status').filter({ hasText: /./ })).toHaveText(/Message sent/);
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
  await form(page)
    .getByRole('button', { name: /transmit/i })
    .click();
  await expect(form(page).getByRole('status').filter({ hasText: /./ })).toHaveText(/offline/);
  await expect(form(page).getByRole('button', { name: /try again/i })).toBeEnabled();
  const link = form(page).getByRole('link', { name: 'Email it instead' });
  await expect(link).toBeVisible();
  const href = (await link.getAttribute('href'))!;
  expect(href).toMatch(new RegExp(`^mailto:${EMAIL}\\?subject=Job%20opportunity`));
  expect(decodeURIComponent(href)).toContain('Would you like to talk about a role?');
  await expect(form(page).getByLabel('Message')).toHaveValue(
    'Would you like to talk about a role?',
  );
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

test('the form in the city works too', async ({ page }) => {
  await page.goto('/#contact');
  await page
    .locator('#contact')
    .getByRole('button', { name: /transmit/i })
    .click();
  await expect(page.locator('#contact').getByLabel('Name')).toBeFocused();
  await expect(page.locator('#contact').getByLabel('Name')).toHaveAttribute('aria-invalid', 'true');
});

test('email, socials and the resume; no phone number', async ({ page }) => {
  await page.goto('/contact');
  const main = page.locator('.about');
  await expect(main.getByRole('link', { name: EMAIL })).toHaveAttribute('href', `mailto:${EMAIL}`);
  for (const name of [/GitHub/, /LinkedIn/, /Résumé/])
    await expect(main.getByRole('link', { name })).toBeVisible();
  await expect(page.locator('a[href^="tel:"]')).toHaveCount(0);
});
