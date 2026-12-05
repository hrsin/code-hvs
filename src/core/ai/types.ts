/**
 * "Ask my portfolio" chat types (Brief §13, ADR-039). Framework-free. A real backend (RAG over
 * src/content, docs/FUTURE_AI.md) implements the same `ChatClient` as the mock.
 */

export type ChatRole = 'user' | 'assistant';

export interface ChatMessage {
  role: ChatRole;
  content: string;
}

export interface SendOptions {
  /** Aborting ends the stream early; the iterator then finishes without throwing. */
  signal?: AbortSignal;
}

export interface ChatClient {
  /** Streams the assistant's reply to the conversation so far, token by token. */
  send(messages: readonly ChatMessage[], opts?: SendOptions): AsyncIterable<string>;
}

/** A page the mock may point to: matched by keywords in the question. */
export interface ChatRoute {
  href: string;
  label: string;
  keywords: readonly string[];
}
