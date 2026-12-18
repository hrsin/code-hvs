/**
 * The collector's rules (ADR-075), for `POST /api/collect`. Never fails loudly: a visitor's page
 * must not care whether analytics work. Nothing about the client (IP, user agent) is stored.
 */
import type { RateLimiter } from '@core/contact/rateLimit';
import { cleanEvent, hashVisitor, isBot, parseBatch, type StoredEvent } from './events';
import type { Store } from './store';

export const MAX_BATCH_BYTES = 16_384;
export const ANALYTICS_DAILY_CAP = 20_000;
/** Per client: a busy reader sends a batch every few seconds at most. */
export const ANALYTICS_RATE_LIMIT = { limit: 60, windowMs: 60_000 } as const;

export interface CollectInput {
  body: unknown;
  bytes: number;
  ip: string;
  userAgent: string;
  country: string | null;
  /** The site's own host, so a referrer from the site itself isn't counted as a source. */
  host: string;
}

export interface CollectDeps {
  store: Store | null;
  limiter: RateLimiter;
  now: number;
  cap?: number;
}

export async function handleCollect(
  input: CollectInput,
  deps: CollectDeps,
): Promise<{ status: 204 | 400 | 413 | 429 }> {
  if (!deps.store) return { status: 204 };
  if (isBot(input.userAgent)) return { status: 204 };
  if (input.bytes > MAX_BATCH_BYTES) return { status: 413 };
  if (!deps.limiter.check(input.ip).allowed) return { status: 429 };
  const events = parseBatch(input.body);
  if (!events) return { status: 400 };
  if (events.length === 0) return { status: 204 };

  // Every click, leave or timing must belong to a page view, in this batch or an earlier one.
  const inBatch = new Set(events.filter((e) => e.t === 'view').map((e) => e.view));
  const needed = [...new Set(events.filter((e) => e.t !== 'view').map((e) => e.view))];
  for (const view of needed) {
    if (!inBatch.has(view) && !(await deps.store.hasView(view))) return { status: 400 };
  }

  const cap = deps.cap ?? ANALYTICS_DAILY_CAP;
  if ((await deps.store.countToday(deps.now)) + events.length > cap) {
    await deps.store.addDropped(deps.now, events.length);
    return { status: 204 };
  }
  const ctx = {
    now: deps.now,
    country: input.country,
    userAgent: input.userAgent,
    host: input.host,
  };
  // The raw ID never reaches the database: only its hash (ADR-075, /privacy).
  const cleaned = await Promise.all(
    events.map(async (e): Promise<StoredEvent> => {
      const c = cleanEvent(e, ctx);
      return c.t === 'view' && c.visitor ? { ...c, visitor: await hashVisitor(c.visitor) } : c;
    }),
  );
  await deps.store.insertEvents(cleaned);
  return { status: 204 };
}
