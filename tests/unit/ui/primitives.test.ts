// @vitest-environment node
// Astro's container renders .astro components only outside jsdom.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { describe, expect, it } from 'vitest';
import Heading from '@ui/components/Heading.astro';
import Toast from '@ui/components/Toast.astro';

const DIR = 'src/ui/components';
/** Not Brief §6 primitives: a sprite sheet, a Markdown wrapper and a lab widget (AUDIT B6.5). */
const NOT_PRIMITIVES = new Set(['IconSprite.astro', 'Prose.astro', 'AiTerminal.astro']);

const behaviorProps = {
  behaviors: ['glitch'],
  behaviorOpts: { glitch: { intensity: 0.2 } },
};
const OPTS_ATTR = 'data-behavior-opts="{&quot;glitch&quot;:{&quot;intensity&quot;:0.2}}"';

describe('§6 primitives accept behaviors and behaviorOpts', () => {
  it('every primitive declares BehaviorProps and writes or forwards the attributes', () => {
    const files = readdirSync(DIR).filter((f) => f.endsWith('.astro') && !NOT_PRIMITIVES.has(f));
    expect(files.length).toBeGreaterThan(15);
    const missing = files.filter((f) => {
      const src = readFileSync(join(DIR, f), 'utf8');
      const declares = /interface Props extends [^{]*\bBehaviorProps\b/.test(src);
      // Either renders the data attributes itself, or spreads its props into one that does.
      const wires = src.includes('behaviorAttrs(') || /\{\.\.\.rest\}/.test(src);
      return !(declares && wires);
    });
    expect(missing).toEqual([]);
  });

  it('Toast puts them on the live region', async () => {
    const container = await AstroContainer.create();
    const html = await container.renderToString(Toast, { props: behaviorProps });
    expect(html).toMatch(/<section[^>]*data-toast-region[^>]*data-behavior="glitch"/);
    expect(html).toContain(OPTS_ATTR);
  });

  it('a forwarding primitive (Heading → Text) reaches the rendered element', async () => {
    const container = await AstroContainer.create();
    const html = await container.renderToString(Heading, {
      props: { level: 2, ...behaviorProps },
      slots: { default: 'Title' },
    });
    expect(html).toMatch(/<h2[^>]*data-behavior="glitch"/);
    expect(html).toContain(OPTS_ATTR);
  });
});
