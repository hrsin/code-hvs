import { describe, expect, it } from 'vitest';
import { isTodoText, SOON_TEXT, todoOwnerHtml } from '@core/content/markdown/todoOwner';

describe('TODO(owner) markers', () => {
  it('only a paragraph that opens with the marker counts', () => {
    expect(isTodoText('  TODO(owner): What failed?')).toBe(true);
    expect(isTodoText('Shipped; TODO(owner) add numbers.')).toBe(false);
  });

  it('prod: a quiet note, one per run; the question is never shipped', () => {
    const first = todoOwnerHtml('TODO(owner): What was <failing>?', 'prod');
    expect(first).toBe(`<p class="todo-owner" data-todo-owner="soon">${SOON_TEXT}</p>`);
    expect(first).not.toContain('failing');
    expect(todoOwnerHtml('TODO(owner): more', 'prod', true)).toBeNull();
  });

  it('dev: every marker is highlighted, with the question escaped', () => {
    expect(todoOwnerHtml('TODO(owner): What was <failing>?', 'dev', true)).toBe(
      '<aside class="todo-owner" data-todo-owner="dev"><strong>TODO(owner)</strong> What was &lt;failing&gt;?</aside>',
    );
  });
});
