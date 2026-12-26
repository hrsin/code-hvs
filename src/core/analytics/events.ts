/**
 * Analytics events (fix list 5b, ADR-075): what the browser may send, and what the server keeps.
 * A batch is all or nothing. The server adds the time, country, continent and device class, and
 * reduces the referrer to its host and the screen's width to a class (ADR-114). It never keeps the IP or the user agent.
 */
import { z } from '@core/zod';
import { cityEvent } from './cityEvent';
import { continentOf } from './continents';
import { screenClass, type ScreenClass } from './visitDevices';

export const MAX_BATCH = 50;
export const MAX_SCREEN = 20_000;

const id = z.string().min(1).max(64);
const frac = z.number().min(0).max(1);
const ms = z
  .number()
  .int()
  .min(0)
  .max(24 * 60 * 60_000);
/**
 * A public page of the site: one leading slash, no query or hash, no dot segments or
 * backslashes, and never the lab or the API. The heat map frames these paths in the lab, so a
 * forged one must never reach it (ADR-075).
 */
export function isPublicPath(p: string): boolean {
  return (
    p.length <= 200 &&
    /^\/[^?#\s\\]*$/.test(p) &&
    !p.startsWith('//') &&
    !/(^|\/)\.\.?(\/|$)/.test(p) &&
    !/^\/(lab|api|og)(\/|$)/.test(p)
  );
}
const path = z.string().max(200).refine(isPublicPath);
/** A UTM value: short, printable, no markup (ADR-079). Lowercased by `cleanEvent`. */
const tag = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[\w .+-]+$/);

/** Conversions and outbound clicks (ADR-079): which kind of link, never its address. */
export const ACT_KINDS = ['resume', 'email', 'linkedin', 'github', 'demo', 'repo', 'out'] as const;
export type ActKind = (typeof ACT_KINDS)[number];
/** Problems a page view met (ADR-079): a missing page, or a script error (no message kept). */
export const ERROR_KINDS = ['notfound', 'js'] as const;
export type ErrorKind = (typeof ERROR_KINDS)[number];

const schema = z.discriminatedUnion('t', [
  z.strictObject({
    t: z.literal('view'),
    view: id,
    path,
    ref: z.string().max(500).optional(),
    w: z.number().int().min(0).max(10_000),
    h: z.number().int().min(0).max(10_000),
    /** `screen.width`; absent from pages opened before it was asked for. */
    screen: z.number().int().min(0).max(MAX_SCREEN).optional(),
    first: z.literal(true).optional(),
    visitor: id.optional(),
    utm: z
      .strictObject({ source: tag, medium: tag.optional(), campaign: tag.optional() })
      .optional(),
  }),
  z.strictObject({
    t: z.literal('leave'),
    view: id,
    ms,
    /** Slowest interaction (ms) and layout shift of this page view, when the browser measured them. */
    inp: ms.optional(),
    cls: z.number().min(0).max(10).optional(),
    /** How far down the page the reader got: 0 (top) to 1 (the bottom was on screen). */
    scroll: frac.optional(),
  }),
  z.strictObject({ t: z.literal('click'), view: id, x: frac, y: frac }),
  z.strictObject({ t: z.literal('speed'), view: id, ttfb: ms, lcp: ms.optional() }),
  z.strictObject({ t: z.literal('act'), view: id, kind: z.enum(ACT_KINDS) }),
  z.strictObject({ t: z.literal('error'), view: id, kind: z.enum(ERROR_KINDS) }),
  cityEvent,
]);

export type ClientEvent = z.infer<typeof schema>;
export type Device = 'phone' | 'tablet' | 'desktop';
type Reduced<T> = T extends unknown ? Omit<T, 'ref' | 'screen'> : never;
export type StoredEvent = Reduced<ClientEvent> & {
  at: number;
  country: string | null;
  continent: string | null;
  device: Device;
  refHost?: string;
  /** On a computer's page views, when it sent its screen's width. */
  screenClass?: ScreenClass;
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
  const { ref, utm, screen, ...rest } = e;
  const size = base.device === 'desktop' ? screenClass(screen) : null;
  const refHost = refHostOf(ref, ctx.host);
  const low = utm && {
    source: utm.source.toLowerCase(),
    ...(utm.medium ? { medium: utm.medium.toLowerCase() } : {}),
    ...(utm.campaign ? { campaign: utm.campaign.toLowerCase() } : {}),
  };
  return {
    ...rest,
    ...base,
    ...(refHost ? { refHost } : {}),
    ...(low ? { utm: low } : {}),
    ...(size ? { screenClass: size } : {}),
  } as StoredEvent;
}

/** `/projects/<slug>` → slug; anything else → null. */
/** The browser's visitor ID, scrambled before it is stored (SHA-256, hex). */
export async function hashVisitor(id: string): Promise<string> {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(id));
  return [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function projectSlug(p: string): string | null {
  const m = /^\/projects\/([^/]+)\/?$/.exec(p);
  return m ? m[1]! : null;
}
