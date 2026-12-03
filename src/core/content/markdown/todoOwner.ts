/**
 * `TODO(owner)` markers: paragraphs that start with `TODO(owner)` are questions for the site
 * owner (CLAUDE.md: never invent resume facts). In production a run of consecutive markers
 * becomes one quiet "Details coming soon." note and the questions are never shipped; in dev
 * every marker stays visible and highlighted so the gaps are easy to find.
 * Pure decisions only; the Markdown processor adapter lives in `ui/lib/markdownPlugins.ts`.
 */
import { escapeHtml } from './escape.ts';

export const TODO_MARK = 'TODO(owner)';
export const SOON_TEXT = 'Details coming soon.';
export type TodoMode = 'dev' | 'prod';

/** Does this paragraph text open with the marker? (A TODO mid-sentence is left alone.) */
export const isTodoText = (text: string): boolean => text.trimStart().startsWith(TODO_MARK);

/**
 * What replaces a marker paragraph: HTML, or null to drop it (prod, when the paragraph before it
 * was a marker too, so a run collapses into one note).
 */
export function todoOwnerHtml(text: string, mode: TodoMode, prevIsTodo = false): string | null {
  if (mode === 'prod') {
    return prevIsTodo ? null : `<p class="todo-owner" data-todo-owner="soon">${SOON_TEXT}</p>`;
  }
  const rest = text
    .trimStart()
    .slice(TODO_MARK.length)
    .replace(/^[:\s]+/, '');
  return `<aside class="todo-owner" data-todo-owner="dev"><strong>${TODO_MARK}</strong> ${escapeHtml(rest)}</aside>`;
}
