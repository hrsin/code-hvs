import { describe, expect, it, vi } from 'vitest';
import {
  diagramId,
  findDiagrams,
  mermaidHtml,
  normalizeSource,
  pendingFigureHtml,
  titleFromMeta,
} from '@core/content/markdown/mermaid';

const SRC = 'flowchart LR\n  A --> B';

describe('diagram ids', () => {
  it('are 16 hex, stable, and ignore line endings / trailing whitespace', () => {
    const id = diagramId(SRC);
    expect(id).toMatch(/^[0-9a-f]{16}$/);
    expect(diagramId('flowchart LR  \r\n  A --> B\n\n')).toBe(id);
    expect(diagramId('flowchart LR\n  A --> C')).not.toBe(id);
    expect(normalizeSource(' x \r\n')).toBe('x');
  });
  it('titles come from the fence meta', () => {
    expect(titleFromMeta('title="ECU blocks"')).toBe('ECU blocks');
    expect(titleFromMeta('')).toBeUndefined();
    expect(titleFromMeta(null)).toBeUndefined();
  });
});

describe('findDiagrams', () => {
  it('finds mermaid fences (backticks or tildes) and skips other code', () => {
    const md = [
      '# T',
      '```mermaid title="One"',
      SRC,
      '```',
      '```ts',
      'const a = 1;',
      '```',
      '~~~mermaid',
      'graph TD',
      '~~~',
    ].join('\r\n');
    const found = findDiagrams(md);
    expect(found.map((d) => d.title)).toEqual(['One', undefined]);
    expect(found[0]!.id).toBe(diagramId(SRC));
    expect(found[1]!.source).toBe('graph TD');
  });
});

describe('mermaidHtml', () => {
  it('wraps the committed SVG in a labelled figure with the source as a text equivalent', () => {
    const lookup = vi.fn(() => '<svg id="d"></svg>');
    const html = mermaidHtml(SRC, 'title="A & B"', { lookup, onMissing: () => 'never' });
    expect(lookup).toHaveBeenCalledWith(diagramId(SRC));
    expect(html).toContain('role="img" aria-label="A &amp; B"><svg id="d"></svg>');
    expect(html).toContain('<figcaption>A &amp; B</figcaption>');
    expect(html).toContain('A --&gt; B');
  });

  it('a missing SVG goes to onMissing: a dev placeholder, or a build error', () => {
    const none = () => undefined;
    expect(mermaidHtml(SRC, null, { lookup: none, onMissing: pendingFigureHtml })).toContain(
      'npm run diagrams',
    );
    const fail = () =>
      mermaidHtml(SRC, null, {
        lookup: none,
        onMissing: () => {
          throw new Error('missing');
        },
      });
    expect(fail).toThrow('missing');
  });
});
