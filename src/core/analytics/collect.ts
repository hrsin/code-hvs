/**
 * The collector's rules (ADR-075), for `POST /api/collect`. Never fails loudly: a visitor's page
 * must not care whether analytics work. Nothing about the client (IP, user agent) is stored.
 */
import type { RateLimiter } from '@core/contact/rateLimit';
import { knownPage } from '@core/content/publicPages';
import {
  cleanEvent,
  hashVisitor,
  isBot,
  parseBatch,
  type ClientEvent,
  type StoredEvent,
} from './events';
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
  /** The site's real pages (`publicPages`). See `countedEvents` for any other path (ADR-121). */
  pages: ReadonlySet<string>;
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
  const parsed = parseBatch(input.body);
  if (!parsed) return { status: 400 };
  const events = countedEvents(parsed, deps.pages);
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

/**
 * Keeps views of real pages, under one spelling, and drops views of anything else (a dev-only
 * page, a forged path) with whatever in the batch belongs to them (ADR-121). A missing page is
 * kept when the 404 page reported it in the same batch: the lab lists those as problems.
 */
function countedEvents(events: ClientEvent[], pages: ReadonlySet<string>): ClientEvent[] {
  const missing = new Set(
    events.flatMap((e) => (e.t === 'error' && e.kind === 'notfound' ? [e.view] : [])),
  );
  const dropped = new Set(
    events.flatMap((e) =>
      e.t === 'view' && knownPage(e.path, pages) === null && !missing.has(e.view) ? [e.view] : [],
    ),
  );
  return events
    .filter((e) => !dropped.has(e.view))
    .map((e) => (e.t === 'view' ? { ...e, path: knownPage(e.path, pages) ?? e.path } : e));
}
