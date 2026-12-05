/**
 * The terminal's conversation state (ADR-039), framework-free: history, one stream at a time,
 * stop and clear. The UI renders `state` whenever `onChange` fires; it never touches the client.
 */
import type { ChatClient, ChatMessage } from './types';

export interface ChatEntry extends ChatMessage {
  /** The reply was cut short by Stop (or Clear). */
  stopped?: boolean;
}

export interface ChatState {
  messages: readonly ChatEntry[];
  streaming: boolean;
}

export interface ChatController {
  readonly state: ChatState;
  /** Sends a question; ignored while a reply streams or when the text is blank. */
  ask(text: string): Promise<void>;
  stop(): void;
  clear(): void;
}

/** Longest question accepted; longer input is cut. */
export const MAX_QUESTION = 500;

export function createChatController(
  client: ChatClient,
  onChange: (state: ChatState) => void = () => {},
): ChatController {
  let messages: ChatEntry[] = [];
  let streaming = false;
  let abort: AbortController | null = null;
  const emit = () => onChange({ messages: [...messages], streaming });

  const controller: ChatController = {
    get state() {
      return { messages: [...messages], streaming };
    },
    async ask(text) {
      const question = text.trim().slice(0, MAX_QUESTION);
      if (!question || streaming) return;
      messages = [...messages, { role: 'user', content: question }];
      const reply: ChatEntry = { role: 'assistant', content: '' };
      messages = [...messages, reply];
      streaming = true;
      const current = new AbortController();
      abort = current;
      emit();
      const history = messages.slice(0, -1).map(({ role, content }) => ({ role, content }));
      try {
        for await (const token of client.send(history, { signal: current.signal })) {
          if (current.signal.aborted) break;
          reply.content += token;
          emit();
        }
      } catch {
        if (!current.signal.aborted) reply.content ||= 'Something went wrong. Try again.';
      } finally {
        if (current.signal.aborted) reply.stopped = true;
        if (abort === current) {
          abort = null;
          streaming = false;
        }
        emit();
      }
    },
    stop() {
      abort?.abort();
    },
    clear() {
      abort?.abort();
      messages = [];
      emit();
    },
  };
  return controller;
}

export type Segment = { text: string } | { text: string; href: string };

/**
 * Splits a reply into text and site links: every `/path` (letters, digits, `-`, `/`, `#`)
 * standing alone becomes a link. Renderers build DOM from segments, never HTML strings.
 */
export function linkify(text: string): Segment[] {
  const out: Segment[] = [];
  const re = /(^|\s)(\/[a-z0-9][a-z0-9\-/#]*[a-z0-9]|\/)(?=[\s.,;:!?)]|$)/gi;
  let last = 0;
  for (const m of text.matchAll(re)) {
    const start = m.index + m[1]!.length;
    if (start > last) out.push({ text: text.slice(last, start) });
    out.push({ text: m[2]!, href: m[2]! });
    last = start + m[2]!.length;
  }
  if (last < text.length) out.push({ text: text.slice(last) });
  return out;
}
