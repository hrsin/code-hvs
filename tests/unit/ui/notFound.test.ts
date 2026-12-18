// @vitest-environment node
// Astro's container renders .astro components only outside jsdom.
import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { describe, expect, it } from 'vitest';
import NotFound from '../../../src/pages/404.astro';

describe('404 page', () => {
  it('tells analytics it is not one of the site pages (ADR-079)', async () => {
    const container = await AstroContainer.create();
    const html = await container.renderToString(NotFound, {
      request: new Request('https://code-hvs.com/no-such-page'),
    });
    expect(html).toMatch(/<head>[\s\S]*<meta name="analytics" content="off"[\s\S]*<\/head>/);
  });
});
