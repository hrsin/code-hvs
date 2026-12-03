/**
 * Sätteri (Astro's Markdown processor) plugins: thin visitors over the pure decisions in
 * `core/content/markdown`. A framework port re-wraps the same helpers for its own pipeline.
 * Imported by `astro.config.mjs`, so relative imports only (no path aliases at config time).
 */
import type { satteri } from '@astrojs/markdown-satteri';
import { mermaidHtml, type MermaidOpts } from '../../core/content/markdown/mermaid.ts';
import { isTodoText, todoOwnerHtml, type TodoMode } from '../../core/content/markdown/todoOwner.ts';

type MdastPlugins = NonNullable<NonNullable<Parameters<typeof satteri>[0]>['mdastPlugins']>;
type Plugin = Extract<MdastPlugins[number], { name: string }>;

/** `TODO(owner)` paragraphs → dev highlight / prod "details coming soon" (one per run). */
export function todoOwnerPlugin(mode: TodoMode): Plugin {
  return {
    name: 'hvs-todo-owner',
    paragraph(node, ctx) {
      const text = ctx.textContent(node);
      if (!isTodoText(text)) return;
      const i = ctx.indexOf(node) ?? 0;
      const prev = i > 0 ? ctx.parent(node)?.children[i - 1] : undefined;
      const prevIsTodo = prev?.type === 'paragraph' && isTodoText(ctx.textContent(prev));
      const out = todoOwnerHtml(text, mode, prevIsTodo);
      if (out === null) ctx.removeNode(node);
      else return { rawHtml: out };
    },
  };
}

/** ```mermaid fences → the committed SVG in a labelled figure (ADR-027). */
export function mermaidPlugin(opts: MermaidOpts): Plugin {
  return {
    name: 'hvs-mermaid',
    code(node) {
      if (node.lang !== 'mermaid') return;
      return { rawHtml: mermaidHtml(node.value, node.meta, opts) };
    },
  };
}
