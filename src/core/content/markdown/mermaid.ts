/**
 * Mermaid at build time (ADR-027): a ```mermaid fence is replaced by a pre-rendered SVG looked
 * up by the hash of its source. `npm run diagrams` renders missing SVGs into
 * `src/content/diagrams/<id>.svg` (committed), so builds (Vercel included) need no browser and
 * the page ships no Mermaid JS. The fence's meta can carry a title: ```mermaid title="ECU blocks"
 * It labels the figure and becomes its caption; the source stays available as a text equivalent.
 */
import { escapeHtml } from './escape.ts';

export interface Diagram {
  id: string;
  source: string;
  title: string | undefined;
}

/** Line endings and trailing whitespace don't change a diagram's id. */
export const normalizeSource = (source: string): string =>
  source
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map((l) => l.trimEnd())
    .join('\n')
    .trim();

/** Stable 16-hex id (two FNV-1a 32-bit passes with different seeds); not a security hash. */
export function diagramId(source: string): string {
  const text = normalizeSource(source);
  const pass = (seed: number) => {
    let h = seed >>> 0;
    for (let i = 0; i < text.length; i++) {
      h ^= text.charCodeAt(i);
      h = Math.imul(h, 0x01000193) >>> 0;
    }
    return h.toString(16).padStart(8, '0');
  };
  return pass(0x811c9dc5) + pass(0x01000193);
}

export const titleFromMeta = (meta: string | null | undefined): string | undefined =>
  /title="([^"]*)"/.exec(meta ?? '')?.[1]?.trim() || undefined;

/** Every mermaid fence in a Markdown file (for the render script). */
export function findDiagrams(markdown: string): Diagram[] {
  const out: Diagram[] = [];
  const fence = /^(`{3,}|~{3,})mermaid([^\n]*)\n([\s\S]*?)\n\1[ \t]*$/gm;
  for (const m of markdown.replace(/\r\n?/g, '\n').matchAll(fence)) {
    const source = normalizeSource(m[3]!);
    out.push({ id: diagramId(source), source, title: titleFromMeta(m[2]) });
  }
  return out;
}

export function figureHtml(d: Diagram, svg: string): string {
  const label = escapeHtml(d.title ?? 'Diagram');
  return [
    `<figure class="diagram" data-diagram="${d.id}">`,
    `<div class="diagram__svg" role="img" aria-label="${label}">${svg}</div>`,
    d.title ? `<figcaption>${label}</figcaption>` : '',
    `<details class="diagram__source"><summary>Diagram as text</summary><pre><code>${escapeHtml(d.source)}</code></pre></details>`,
    `</figure>`,
  ].join('');
}

/** Dev stand-in for a diagram that has not been rendered yet: the source, flagged. */
export function pendingFigureHtml(d: Diagram): string {
  return [
    `<figure class="diagram diagram--pending" data-diagram="${d.id}">`,
    `<p class="todo-owner" data-todo-owner="dev"><strong>Diagram not rendered</strong> Run <code>npm run diagrams</code>.</p>`,
    `<pre><code>${escapeHtml(d.source)}</code></pre>`,
    `</figure>`,
  ].join('');
}

export interface MermaidOpts {
  /** The committed SVG for an id, or undefined if it has not been rendered yet. */
  lookup: (id: string) => string | undefined;
  /** HTML to show instead (dev), or throw (build). */
  onMissing: (d: Diagram) => string;
}

/** The HTML that replaces one ```mermaid fence (its value and meta). */
export function mermaidHtml(
  value: string,
  meta: string | null | undefined,
  opts: MermaidOpts,
): string {
  const source = normalizeSource(value);
  const d: Diagram = { id: diagramId(source), source, title: titleFromMeta(meta) };
  const svg = opts.lookup(d.id);
  return svg === undefined ? opts.onMissing(d) : figureHtml(d, svg);
}
