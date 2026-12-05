/**
 * Chat clients (Brief §13, ADR-039). `createMockChatClient` streams a canned reply token by
 * token: it never states facts, it only says the live assistant is not online yet and points to
 * the pages whose keywords match the question (routes come from content, passed in). Swapping
 * in a real backend means another `ChatClient`, not a UI change.
 */
import type { ChatClient, ChatMessage, ChatRoute, SendOptions } from './types';

export interface MockOptions {
  routes: readonly ChatRoute[];
  /** Pause between tokens (0 streams at once, e.g. with reduced motion). */
  delayMs?: number;
  /** Where to send a question nothing matched. */
  fallback?: { href: string; label: string };
  /** Injected for tests; defaults to setTimeout. */
  sleep?: (ms: number, signal?: AbortSignal) => Promise<void>;
}

const words = (text: string) => text.toLowerCase().match(/[a-z0-9+#.-]+/g) ?? [];

/** Routes whose keywords appear in the question, best match first, at most `limit`. */
export function matchRoutes(
  question: string,
  routes: readonly ChatRoute[],
  limit = 2,
): ChatRoute[] {
  const asked = new Set(words(question));
  return routes
    .map((r) => ({ r, score: r.keywords.filter((k) => asked.has(k.toLowerCase())).length }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((x) => x.r);
}

/** The canned reply for a question. Only routing, never claims about the owner. */
export function cannedReply(
  question: string,
  routes: readonly ChatRoute[],
  fallback = { href: '/projects', label: 'the project index' },
): string {
  const intro = 'The live assistant is still coming online, so this is a canned reply.';
  const hits = matchRoutes(question, routes);
  if (hits.length === 0) {
    return `${intro} A good place to start is ${fallback.label}: see ${fallback.href}`;
  }
  const refs = hits.map((r) => `${r.label}: see ${r.href}`).join('. ');
  return `${intro} The closest pages: ${refs}`;
}

/** Splits text into tokens that keep their trailing whitespace, so joining restores it. */
export const tokenize = (text: string): string[] => text.match(/\S+\s*/g) ?? [];

const defaultSleep = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((resolve) => {
    if (ms <= 0 || signal?.aborted) return resolve();
    const t = setTimeout(resolve, ms);
    signal?.addEventListener('abort', () => (clearTimeout(t), resolve()), { once: true });
  });

export function createMockChatClient(opts: MockOptions): ChatClient {
  const { routes, delayMs = 24, fallback, sleep = defaultSleep } = opts;
  return {
    async *send(messages: readonly ChatMessage[], sendOpts: SendOptions = {}) {
      const { signal } = sendOpts;
      const question = [...messages].reverse().find((m) => m.role === 'user')?.content ?? '';
      for (const token of tokenize(cannedReply(question, routes, fallback))) {
        if (signal?.aborted) return;
        await sleep(delayMs, signal);
        if (signal?.aborted) return;
        yield token;
      }
    },
  };
}
