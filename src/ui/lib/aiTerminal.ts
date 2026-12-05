/**
 * AiTerminal DOM adapter (ADR-039). Only pages that render <AiTerminal> (flag `aiChat` on) ship
 * this script; the chat code itself (`@core/ai/*`) loads on first open. Wires open/close, the
 * `/` shortcut, Escape, focus, and renders controller state as DOM (text nodes and links only).
 * The element persists across view transitions; listeners attach once per element.
 */
import type { ChatController, ChatState } from '@core/ai/chat';
import type { ChatRoute } from '@core/ai/types';

const READY = 'aiReady';

function isTyping(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName);
}

const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

function setup(root: HTMLElement): void {
  if (root.dataset[READY]) return;
  root.dataset[READY] = 'true';
  const q = <T extends HTMLElement>(sel: string) => root.querySelector<T>(sel)!;
  const launcher = q<HTMLButtonElement>('[data-ai-open]');
  const panel = q<HTMLElement>('[data-ai-panel]');
  const log = q<HTMLElement>('[data-ai-log]');
  const empty = q<HTMLElement>('[data-ai-empty]');
  const form = q<HTMLFormElement>('[data-ai-form]');
  const input = q<HTMLInputElement>('[data-ai-input]');
  const send = q<HTMLButtonElement>('[data-ai-send]');
  const stop = q<HTMLButtonElement>('[data-ai-stop]');
  const routes = JSON.parse(root.dataset.routes ?? '[]') as ChatRoute[];

  let chat: ChatController | null = null;
  let linkify: typeof import('@core/ai/chat').linkify | null = null;

  async function controller(): Promise<ChatController> {
    if (chat) return chat;
    const [{ createChatController, linkify: lf }, { createMockChatClient }] = await Promise.all([
      import('@core/ai/chat'),
      import('@core/ai/chatClient'),
    ]);
    linkify = lf;
    const client = createMockChatClient({ routes, delayMs: reducedMotion() ? 0 : 24 });
    chat = createChatController(client, render);
    return chat;
  }

  function render(state: ChatState): void {
    log.setAttribute('aria-busy', String(state.streaming));
    send.hidden = state.streaming;
    stop.hidden = !state.streaming;
    empty.hidden = state.messages.length > 0;
    log.querySelectorAll('[data-ai-msg]').forEach((el) => el.remove());
    state.messages.forEach((m, i) => {
      const item = document.createElement('div');
      item.className = 'ai-term__msg';
      item.dataset.aiMsg = m.role;
      const done = !(state.streaming && i === state.messages.length - 1);
      if (m.role === 'assistant' && done && linkify) {
        for (const seg of linkify(m.content)) {
          if ('href' in seg) {
            const a = document.createElement('a');
            a.href = seg.href;
            a.textContent = seg.text;
            item.append(a);
          } else item.append(seg.text);
        }
      } else item.textContent = m.content;
      if (m.stopped) {
        const note = document.createElement('span');
        note.className = 'ai-term__stopped';
        note.textContent = ' [stopped]';
        item.append(note);
      }
      log.append(item);
    });
    log.scrollTop = log.scrollHeight;
  }

  const open = () => {
    panel.hidden = false;
    launcher.setAttribute('aria-expanded', 'true');
    root.dataset.open = 'true';
    input.focus();
    void controller();
  };
  const close = () => {
    panel.hidden = true;
    launcher.setAttribute('aria-expanded', 'false');
    delete root.dataset.open;
    launcher.focus();
  };

  launcher.addEventListener('click', () => (panel.hidden ? open() : close()));
  q('[data-ai-close]').addEventListener('click', close);
  q('[data-ai-clear]').addEventListener('click', async () => {
    (await controller()).clear();
    input.focus();
  });
  stop.addEventListener('click', async () => {
    (await controller()).stop();
    input.focus();
  });
  panel.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      close();
    }
  });
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const text = input.value;
    if (!text.trim()) return;
    input.value = '';
    await (await controller()).ask(text);
  });
}

let keyListener = false;

/** Called on every page load: sets up the (persisted) terminal if this page has one. */
export function bootAiTerminal(): void {
  const root = document.querySelector<HTMLElement>('[data-ai-terminal]');
  if (root) setup(root);
  if (keyListener) return;
  keyListener = true;
  document.addEventListener('keydown', (e) => {
    if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey || isTyping(e.target)) return;
    const current = document.querySelector<HTMLElement>('[data-ai-terminal]');
    const launcher = current?.querySelector<HTMLButtonElement>('[data-ai-open]');
    if (!current || current.dataset.open || !launcher) return;
    e.preventDefault();
    launcher.click();
  });
}
