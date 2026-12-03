/**
 * The Sätteri adapters, run through the real processor Astro uses (`satteri`'s markdownToHtml),
 * so a change in the visitor API shows up here, not only in the build.
 */
import { describe, expect, it } from 'vitest';
import { markdownToHtml } from 'satteri';
import { mermaidPlugin, todoOwnerPlugin } from '../../../src/ui/lib/markdownPlugins';

const MD = [
  '## Problem',
  '',
  'Real text.',
  '',
  'TODO(owner): What was <failing>?',
  '',
  'TODO(owner): Which **tool**?',
  '',
  '## Results',
  '',
  'TODO(owner): numbers',
  '',
  '```mermaid title="Flow"',
  'flowchart LR',
  '  A --> B',
  '```',
  '',
  '```ts',
  'const a = 1;',
  '```',
].join('\n');

const render = async (mode: 'dev' | 'prod') =>
  (
    await markdownToHtml(MD, {
      mdastPlugins: [
        todoOwnerPlugin(mode),
        mermaidPlugin({ lookup: () => '<svg data-test></svg>', onMissing: () => 'missing' }),
      ],
    })
  ).html;

describe('markdown plugins (Sätteri)', () => {
  it('prod: runs of markers collapse to one note per section; questions are not shipped', async () => {
    const html = await render('prod');
    expect(html.match(/data-todo-owner="soon"/g)).toHaveLength(2);
    expect(html).not.toContain('failing');
    expect(html).toContain('<p>Real text.</p>');
  });
  it('dev: every marker is highlighted', async () => {
    const html = await render('dev');
    expect(html.match(/data-todo-owner="dev"/g)).toHaveLength(3);
    expect(html).toContain('What was &lt;failing&gt;?');
    expect(html).toContain('Which tool?');
  });
  it('mermaid fences become figures; other code is untouched', async () => {
    const html = await render('prod');
    expect(html).toContain('<figure class="diagram"');
    expect(html).toContain('<svg data-test></svg>');
    expect(html).toContain('const a = 1;');
  });
});
