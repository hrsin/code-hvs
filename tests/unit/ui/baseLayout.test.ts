// @vitest-environment node
// Astro's container renders .astro components only outside jsdom.
import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { describe, expect, it } from 'vitest';
import BaseLayout from '@ui/layout/BaseLayout.astro';

async function render(props: Record<string, unknown>, slots: Record<string, string> = {}) {
  const container = await AstroContainer.create();
  return container.renderToString(BaseLayout, {
    props: { title: 'Test', ...props },
    slots: { default: '<p>Page body</p>', ...slots },
    request: new Request('https://code-hvs.com/lab'),
  });
}

describe('BaseLayout chrome', () => {
  it('renders the site nav and footer by default', async () => {
    const html = await render({});
    expect(html).toContain('id="site-header"');
    expect(html).toContain('class="site-footer"');
    expect(html).toContain('<main id="main" class="site-main" tabindex="-1">');
    expect(html).toContain('href="#main"');
    expect(html).not.toContain('site-frame');
  });

  it('chrome={false} leaves out the nav and footer, keeps the shell, puts the aside before main', async () => {
    const html = await render({ chrome: false }, { aside: '<nav aria-label="Side">menu</nav>' });
    expect(html).not.toContain('id="site-header"');
    expect(html).not.toContain('class="site-footer"');
    expect(html).toContain('href="#main"');
    expect(html).toContain('Page body');
    expect(html).toContain('astro-view-transitions-enabled'); // ClientRouter is still there
    // The aside sits outside <main>, so the skip link lands on the page, past the menu.
    expect(html).toMatch(/aria-label="Side"[\s\S]*<main id="main"[\s\S]*Page body/);
    expect(html).not.toMatch(/<main[^>]*>[\s\S]*aria-label="Side"/);
  });
});
