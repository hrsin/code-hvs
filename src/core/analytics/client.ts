/**
 * The browser side of analytics (ADR-075), framework-free. Decides whether to send at all, keeps
 * the visitor's choice, and batches events for `/api/collect`. Storage may throw (privacy modes):
 * that counts as "nothing stored", never as an error on the page.
 */
import { cityFields, type CityReading } from './cityEvent';
import type { ActKind, ClientEvent, ErrorKind } from './events';

/** The server's limit (`MAX_SCREEN`); not imported, so the browser is not sent the schema. */
const MAX_SCREEN = 20_000;

export const CONSENT_KEY = 'hvs-analytics-consent';
export const VISITOR_KEY = 'hvs-visitor';
/** `'1'`: the owner's browser, never counted. `'off'`: the owner chose to be counted. */
export const OWNER_KEY = 'hvs-owner';
/** In sessionStorage: set once a visit has started in this tab. */
export const SESSION_KEY = 'hvs-session';
export const FLUSH_AT = 20;

function read(storage: Storage, key: string): string | null {
  try {
    return storage.getItem(key);
  } catch {
    return null;
  }
}
function write(storage: Storage, key: string, value: string | null): void {
  try {
    if (value === null) storage.removeItem(key);
    else storage.setItem(key, value);
  } catch {
    // Storage refused: the choice lasts for this page only.
  }
}

export function shouldTrack(env: {
  path: string;
  search: string;
  dnt: boolean;
  gpc: boolean;
  storage: Storage;
}): boolean {
  if (env.path === '/lab' || env.path.startsWith('/lab/')) return false;
  if (new URLSearchParams(env.search).get('heatmap') === '1') return false;
  if (env.dnt || env.gpc) return false;
  return read(env.storage, OWNER_KEY) !== '1';
}

export function consentOf(storage: Storage): 'yes' | 'no' | null {
  const v = read(storage, CONSENT_KEY);
  return v === 'yes' || v === 'no' ? v : null;
}

/** Accept keeps (or makes) the visitor ID; Decline deletes it. */
export function setConsent(storage: Storage, yes: boolean, makeId: () => string): void {
  write(storage, CONSENT_KEY, yes ? 'yes' : 'no');
  if (!yes) return write(storage, VISITOR_KEY, null);
  if (!read(storage, VISITOR_KEY)) write(storage, VISITOR_KEY, makeId());
}

const round4 = (v: number) => Math.round(Math.min(1, Math.max(0, v)) * 10_000) / 10_000;
/** A layout shift can exceed 1, unlike a click position; the schema allows up to 10. */
const shift4 = (v: number) => Math.round(Math.min(10, Math.max(0, v)) * 10_000) / 10_000;
const whole = (v: number) => Math.max(0, Math.round(v));

export type Utm = { source: string; medium?: string; campaign?: string };

/** `utm_source`, `utm_medium` and `utm_campaign` from a query string; null without a source. */
export function utmOf(search: string): Utm | null {
  const q = new URLSearchParams(search);
  const clean = (k: string) => {
    const v = q.get(k)?.trim().slice(0, 64);
    return v && /^[\w .+-]+$/.test(v) ? v : undefined;
  };
  const source = clean('utm_source');
  if (!source) return null;
  const medium = clean('utm_medium');
  const campaign = clean('utm_campaign');
  return { source, ...(medium ? { medium } : {}), ...(campaign ? { campaign } : {}) };
}

export interface Sender {
  /** `screen`: the screen's width, to tell a laptop from a large screen (ADR-114). */
  pageView(
    path: string,
    ref: string,
    w: number,
    h: number,
    utm?: Utm | null,
    screen?: number,
  ): void;
  click(x: number, y: number): void;
  speed(ttfb: number, lcp?: number): void;
  /** A conversion or outbound click; sent at once, as the page may be about to go. */
  act(kind: ActKind): void;
  /** A problem with this page view; each kind at most once per view. */
  error(kind: ErrorKind): void;
  /** How the 3D city loaded, or that the visitor left first (ADR-120); sent at once. */
  city(reading: CityReading): void;
  leave(visibleMs: number, vitals?: { inp?: number; cls?: number }, scroll?: number): void;
  flush(): void;
}

export function createSender(deps: {
  send: (body: string) => void;
  storage: Storage;
  session: Storage;
  makeId: () => string;
}): Sender {
  let queue: ClientEvent[] = [];
  let view: string | null = null;
  let errors = new Set<ErrorKind>();

  const flush = () => {
    if (queue.length === 0) return;
    const events = queue;
    queue = [];
    deps.send(JSON.stringify({ events }));
  };
  const push = (e: ClientEvent) => {
    queue.push(e);
    if (queue.length >= FLUSH_AT) flush();
  };

  return {
    pageView(path, ref, w, h, utm, screen) {
      view = deps.makeId();
      errors = new Set();
      const first = read(deps.session, SESSION_KEY) !== '1';
      if (first) write(deps.session, SESSION_KEY, '1');
      const visitor = consentOf(deps.storage) === 'yes' ? read(deps.storage, VISITOR_KEY) : null;
      push({
        t: 'view',
        view,
        path,
        w: whole(w),
        h: whole(h),
        // A width the server would refuse is left out: it would lose the whole batch.
        ...(screen && screen > 0 && screen <= MAX_SCREEN ? { screen: whole(screen) } : {}),
        ...(ref ? { ref: ref.slice(0, 500) } : {}),
        ...(first ? { first: true as const } : {}),
        ...(visitor ? { visitor } : {}),
        // Tags describe how the visit began, so only its first view carries them.
        ...(first && utm ? { utm } : {}),
      });
    },
    click(x, y) {
      if (view) push({ t: 'click', view, x: round4(x), y: round4(y) });
    },
    speed(ttfb, lcp) {
      if (view) push({ t: 'speed', view, ttfb: whole(ttfb), ...(lcp ? { lcp: whole(lcp) } : {}) });
    },
    act(kind) {
      if (!view) return;
      push({ t: 'act', view, kind });
      flush();
    },
    error(kind) {
      if (!view || errors.has(kind)) return;
      errors.add(kind);
      push({ t: 'error', view, kind });
    },
    city(reading) {
      if (!view) return;
      push({ t: 'city', view, ...cityFields(reading) });
      flush();
    },
    leave(visibleMs, vitals, scroll) {
      if (!view) return;
      const inp = vitals?.inp;
      const cls = vitals?.cls;
      push({
        t: 'leave',
        view,
        ms: whole(visibleMs),
        ...(inp !== undefined && Number.isFinite(inp) ? { inp: whole(inp) } : {}),
        ...(cls !== undefined && Number.isFinite(cls) ? { cls: shift4(cls) } : {}),
        ...(scroll !== undefined && Number.isFinite(scroll) ? { scroll: round4(scroll) } : {}),
      });
      view = null; // one leave per view, however often leaving is reported
      flush();
    },
    flush,
  };
}

/** Lab pages call this: the owner's browser is left out, unless they chose to be counted. */
export function markOwner(storage: Storage): void {
  if (read(storage, OWNER_KEY) !== 'off') write(storage, OWNER_KEY, '1');
}
export function ownerCounted(storage: Storage): boolean {
  return read(storage, OWNER_KEY) === 'off';
}
/** The lab switch "Count my visits from this browser". */
export function setOwnerCounted(storage: Storage, yes: boolean): void {
  write(storage, OWNER_KEY, yes ? 'off' : '1');
}
