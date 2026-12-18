// @vitest-environment node
// Astro's container renders .astro components only outside jsdom.
import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { describe, expect, it, vi } from 'vitest';
import type { SessionClaims } from '@core/lab/auth';

// Secrets come from astro:env at request time; the layout only needs the Google settings.
vi.mock('@ui/lib/private', () => ({
  privateSettings: () => ({ google: { email: '', clientId: '', clientSecret: '' } }),
}));

const { default: LabLayout } = await import('@ui/lab/LabLayout.astro');

const NOW = Date.UTC(2026, 11, 18);
const session = (scope: string[], via?: SessionClaims['via']): SessionClaims => ({
  iat: NOW,
  exp: NOW + 60_000,
  scope,
  ...(via ? { via } : {}),
});

async function render(path: string, labSession: SessionClaims) {
  const container = await AstroContainer.create();
  return container.renderToString(LabLayout, {
    props: { title: 'Analytics', intro: 'Your own visits are left out.' },
    slots: { default: '<p>Page body</p>' },
    locals: { labSession },
    request: new Request(`https://code-hvs.com${path}`),
  });
}

describe('LabLayout', () => {
  it('gives the owner the menu, the current link and the Google status', async () => {
    const html = await render('/lab/analytics', session(['/lab'], 'google'));
    expect(html).toMatch(/<nav[^>]*aria-label="Lab"/);
    expect(html).toMatch(/href="\/lab\/analytics"[^>]*aria-current="page"/);
    expect(html.match(/aria-current="page"/g)).toHaveLength(1);
    expect(html).toContain('Google sign-in is off');
    expect(html).toContain('Signed in with Google');
    expect(html).toContain('action="/lab/logout"');
    expect(html).toContain('HS');
    expect(html).toMatch(
      /aria-expanded="false"[^>]*aria-controls=|aria-controls=[^>]*aria-expanded="false"/,
    );
    expect(html).toContain('Analytics');
    expect(html).toContain('Your own visits are left out.');
    expect(html).toContain('Page body');
    // The bare shell: no site header or footer, the menu outside <main>, a way back to the site.
    expect(html).not.toContain('id="site-header"');
    expect(html).not.toContain('class="site-footer"');
    expect(html).toMatch(/<a[^>]*class="lab-brand"[^>]*href="\/"[\s\S]*?back to the site/);
    expect(html).toMatch(/aria-label="Lab"[\s\S]*<main id="main"[\s\S]*Page body/);
  });

  it('says nothing about how the owner signed in when the session does not know', async () => {
    const html = await render('/lab', session(['/lab']));
    expect(html).toMatch(/<nav[^>]*aria-label="Lab"/);
    expect(html).not.toContain('Signed in with');
  });

  it('gives an invited guest the shell without the menu or sign-in details', async () => {
    const html = await render('/lab/projects/x', session(['/lab/projects/x'], 'google'));
    expect(html).not.toMatch(/<nav[^>]*aria-label="Lab"/);
    expect(html).not.toContain('Google sign-in');
    expect(html).not.toContain('Signed in with');
    expect(html).toContain('Page body');
    expect(html).toMatch(/<a[^>]*class="lab-brand"[^>]*href="\/"[\s\S]*?back to the site/);
  });
});
