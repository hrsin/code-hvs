/**
 * "Ask my portfolio" terminal (phase 09 T6). Flag off (the build default): no terminal markup
 * and no terminal JS anywhere. Flag on (the owner's lab preview, ADR-038): open with `/`,
 * streamed reply with page links, stop, clear, Escape, and a full-screen sheet on phones.
 */
import { test, expect, type BrowserContext, type Page } from '@playwright/test';
import { addLabSession, dropsSecureCookies, NO_SECURE_COOKIES_ON_HTTP } from './lab';

// The lab session cookie is Secure; see tests/e2e/lab.ts.
test.skip(dropsSecureCookies, NO_SECURE_COOKIES_ON_HTTP);

async function previewAiChat(context: BrowserContext, baseURL: string) {
  await addLabSession(context, baseURL);
  await context.addCookies([
    {
      name: 'lab_flags',
      value: 'aiChat:1',
      domain: new URL(baseURL).hostname,
      path: '/lab',
      httpOnly: true,
      secure: true,
      sameSite: 'Lax',
    },
  ]);
}

/** Every script the page loaded, with its source text. */
async function loadedScripts(page: Page, path: string) {
  const bodies: string[] = [];
  page.on('response', async (res) => {
    if (res.request().resourceType() === 'script') bodies.push(await res.text().catch(() => ''));
  });
  await page.goto(path);
  await page.waitForLoadState('networkidle');
  return bodies.join('\n') + (await page.content());
}

test.describe('flag off', () => {
  for (const path of ['/', '/projects', '/lab']) {
    test(`${path}: no terminal markup and no terminal JS`, async ({ page, baseURL }) => {
      if (path.startsWith('/lab')) await addLabSession(page.context(), baseURL!);
      const all = await loadedScripts(page, path);
      await expect(page.locator('[data-ai-terminal]')).toHaveCount(0);
      expect(all).not.toContain('data-ai-open');
      expect(all).not.toContain('The live assistant');
    });
  }
});

test.describe('flag on (lab preview)', () => {
  test.beforeEach(async ({ context, baseURL }) => previewAiChat(context, baseURL!));

  test('`/` opens it; a question streams a canned reply with page links', async ({ page }) => {
    await page.goto('/lab');
    // By attribute, not role: the phone sheet hides the launcher while it is open.
    const launcher = page.locator('[data-ai-open]');
    await expect(launcher).toHaveAccessibleName(/Ask my portfolio/);
    await expect(launcher).toHaveAttribute('aria-expanded', 'false');
    await page.locator('body').press('/');
    const panel = page.getByRole('dialog', { name: 'Ask my portfolio' });
    await expect(panel).toBeVisible();
    await expect(launcher).toHaveAttribute('aria-expanded', 'true');
    const input = page.getByLabel('Your question');
    await expect(input).toBeFocused();

    await input.fill('Tell me about the ECU');
    await input.press('Enter');
    const log = panel.getByRole('log');
    await expect(log.locator('[data-ai-msg="user"]')).toHaveText('Tell me about the ECU');
    await expect(log).toHaveAttribute('aria-busy', 'false', { timeout: 10_000 });
    const reply = log.locator('[data-ai-msg="assistant"]');
    await expect(reply).toContainText('canned reply');
    await expect(reply.getByRole('link', { name: '/projects/six-layer-ecu' })).toHaveAttribute(
      'href',
      '/projects/six-layer-ecu',
    );

    await page.keyboard.press('Escape');
    await expect(panel).toBeHidden();
    await expect(launcher).toBeFocused();
  });

  test('stop cuts the reply; clear empties the log', async ({ page }) => {
    await page.goto('/lab');
    await page.getByRole('button', { name: /Ask my portfolio/ }).click();
    const panel = page.getByRole('dialog', { name: 'Ask my portfolio' });
    await page.getByLabel('Your question').fill('skills and stack');
    await page.getByLabel('Your question').press('Enter');
    const stop = panel.getByRole('button', { name: 'Stop' });
    await expect(stop).toBeVisible();
    await stop.click();
    await expect(panel.locator('.ai-term__stopped')).toHaveText('[stopped]');
    await expect(panel.getByRole('button', { name: 'Send' })).toBeVisible();

    await panel.getByRole('button', { name: 'Clear' }).click();
    await expect(panel.locator('[data-ai-msg]')).toHaveCount(0);
    await expect(panel.getByText('Ask about projects')).toBeVisible();
  });

  test('`/` while typing in a field does not open it', async ({ page }) => {
    await page.goto('/lab/ui');
    const field = page.locator('input[type="text"], input[type="email"]').first();
    await field.click();
    await field.press('/');
    await expect(page.getByRole('dialog', { name: 'Ask my portfolio' })).toBeHidden();
  });

  test('on a phone it is a full-screen sheet', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('/lab');
    await page.getByRole('button', { name: /Ask my portfolio/ }).click();
    const box = await page.getByRole('dialog', { name: 'Ask my portfolio' }).boundingBox();
    // Full width, less the scrollbar gutter desktop Chromium reserves (`scrollbar-gutter:
    // stable` on <html>); phones overlay their scrollbars, so there it is the whole width.
    expect(box?.x).toBe(0);
    expect(box?.width).toBeGreaterThanOrEqual(375 - 16);
    expect(box?.height).toBeGreaterThan(800);
  });
});
