/**
 * Analytics events (fix list 5b, ADR-075): what the browser may send, and what the server keeps.
 * A batch is all or nothing. The server adds the time, country, continent and device class, and
 * reduces the referrer to its host. It never keeps the IP or the user agent.
 */
import { z } from '@core/zod';
import { continentOf } from './continents';

export const MAX_BATCH = 50;

const id = z.string().min(1).max(64);
const frac = z.number().min(0).max(1);
const ms = z
  .number()
  .int()
  .min(0)
  .max(24 * 60 * 60_000);
/** A site path: leading slash, no query or hash, bounded. */
const path = z
  .string()
  .max(200)
  .regex(/^\/[^?#\s]*$/);

const schema = z.discriminatedUnion('t', [
  z.strictObject({
    t: z.literal('view'),
    view: id,
    path,
    ref: z.string().max(500).optional(),
    w: z.number().int().min(0).max(10_000),
    h: z.number().int().min(0).max(10_000),
    first: z.literal(true).optional(),
    visitor: id.optional(),
  }),
  z.strictObject({ t: z.literal('leave'), view: id, ms }),
  z.strictObject({ t: z.literal('click'), view: id, x: frac, y: frac }),
  z.strictObject({ t: z.literal('speed'), view: id, ttfb: ms, lcp: ms.optional() }),
]);

export type ClientEvent = z.infer<typeof schema>;
export type Device = 'phone' | 'tablet' | 'desktop';
type WithoutRef<T> = T extends unknown ? Omit<T, 'ref'> : never;
export type StoredEvent = WithoutRef<ClientEvent> & {
  at: number;
  country: string | null;
  continent: string | null;
  device: Device;
  refHost?: string;
};

const batchSchema = z.object({ events: z.array(schema).max(MAX_BATCH) });

export function parseBatch(body: unknown): ClientEvent[] | null {
  if (typeof body !== 'object' || body === null) return null;
  const r = batchSchema.safeParse(body);
  return r.success ? r.data.events : null;
}

const BOT = /bot|crawl|spider|slurp|headless|lighthouse|preview|curl|wget|python|axios|node-fetch/i;

export function isBot(userAgent: string): boolean {
  return !userAgent.trim() || BOT.test(userAgent);
}

export function deviceClass(width: number, userAgent: string): Device {
  if (/ipad|tablet/i.test(userAgent) || (/android/i.test(userAgent) && !/mobile/i.test(userAgent)))
    return 'tablet';
  if (/mobi|iphone|ipod/i.test(userAgent) || (width > 0 && width < 600)) return 'phone';
  return 'desktop';
}

function refHostOf(ref: string | undefined, ownHost: string): string | undefined {
  if (!ref) return undefined;
  try {
    const host = new URL(ref).hostname.toLowerCase().replace(/^www\./, '');
    const own = ownHost.toLowerCase().replace(/^www\./, '');
    return host && host !== own ? host : undefined;
  } catch {
    return undefined;
  }
}

export function cleanEvent(
  e: ClientEvent,
  ctx: { now: number; country: string | null; userAgent: string; host: string },
): StoredEvent {
  const country = ctx.country ? ctx.country.toUpperCase() : null;
  const base = {
    at: ctx.now,
    country,
    continent: continentOf(country),
    device: deviceClass(e.t === 'view' ? e.w : 0, ctx.userAgent),
  };
  if (e.t !== 'view') return { ...e, ...base } as StoredEvent;
  const { ref, ...rest } = e;
  const refHost = refHostOf(ref, ctx.host);
  return { ...rest, ...base, ...(refHost ? { refHost } : {}) } as StoredEvent;
}

/** `/projects/<slug>` → slug; anything else → null. */
export function projectSlug(p: string): string | null {
  const m = /^\/projects\/([^/]+)\/?$/.exec(p);
  return m ? m[1]! : null;
}
