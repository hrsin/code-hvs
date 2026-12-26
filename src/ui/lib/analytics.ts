/**
 * Browser adapter for analytics (ADR-075). Boots once per full load and counts a page view on
 * every change of address: the city app moves with the History API (it fires `popstate`), the
 * older shell with Astro's page swaps (`astro:page-load`). The rules live in core/analytics/client.
 */
import {
  consentOf,
  createSender,
  setConsent,
  shouldTrack,
  utmOf,
  type Sender,
} from '@core/analytics/client';
import { classifyLink, isActKind, scrollFraction, TRACK_ATTR } from '@core/analytics/links';
import { createVitalsTracker } from '@core/analytics/vitalsTracker';
import { watchCityLoad } from './cityLoad';

const ENDPOINT = '/api/collect';
let booted = false;
let barBooted = false;
let privacyBooted = false;

const makeId = () => crypto.randomUUID();

function allowed(): boolean {
  const nav = navigator as Navigator & { globalPrivacyControl?: boolean };
  return shouldTrack({
    path: location.pathname,
    search: location.search,
    dnt: nav.doNotTrack === '1' || (window as { doNotTrack?: string }).doNotTrack === '1',
    gpc: nav.globalPrivacyControl === true,
    storage: localStorage,
  });
}

function send(body: string): void {
  try {
    // A string is sent as text/plain, like a Blob, but Playwright's WebKit can read it (ADR-089).
    if (navigator.sendBeacon?.(ENDPOINT, body)) return;
  } catch {
    // fall through to fetch
  }
  void fetch(ENDPOINT, { method: 'POST', body, keepalive: true }).catch(() => undefined);
}

/** Hide or show the notice for the current page. */
function refreshBar(): void {
  const bar = document.querySelector<HTMLElement>('[data-consent-bar]');
  if (bar) bar.hidden = !allowed() || consentOf(localStorage) !== null;
}

export function bootConsentBar(): void {
  if (barBooted) return refreshBar();
  barBooted = true;
  document.addEventListener('click', (e) => {
    const button = (e.target as Element | null)?.closest<HTMLElement>('[data-consent]');
    if (!button) return;
    setConsent(localStorage, button.dataset.consent === 'yes', makeId);
    refreshBar();
  });
  refreshBar();
  document.addEventListener('astro:page-load', refreshBar);
  addEventListener('popstate', refreshBar);
}

/** Wires the browser's observers to the tracker (ADR-078). Unsupported types report nothing. */
function watchVitals() {
  const supported = (type: string) => {
    try {
      return PerformanceObserver.supportedEntryTypes?.includes(type) === true;
    } catch {
      return false;
    }
  };
  const tracker = createVitalsTracker({
    clsSupported: supported('layout-shift'),
    inpSupported: supported('event'),
  });
  const observers: { take(): void }[] = [];
  const watch = (
    type: string,
    init: PerformanceObserverInit & { durationThreshold?: number },
    feed: (entries: PerformanceEntryList) => void,
  ) => {
    if (!supported(type)) return;
    try {
      const o = new PerformanceObserver((list) => feed(list.getEntries()));
      o.observe({ type, ...init });
      observers.push({ take: () => feed(o.takeRecords()) });
    } catch {
      // Observing failed: this vital is simply not sent.
    }
  };
  watch('event', { durationThreshold: 40, buffered: false }, (l) =>
    tracker.addEvents(l as unknown as PerformanceEventTiming[]),
  );
  // Quick interactions fall under the event threshold; the first input is always reported, so a
  // page load with any interaction sends an INP (ADR-078).
  watch('first-input', { buffered: true }, (l) =>
    tracker.addFirstInput(l as unknown as PerformanceEventTiming[]),
  );
  watch('layout-shift', { buffered: true }, (l) =>
    tracker.addShifts(l as unknown as Parameters<typeof tracker.addShifts>[0]),
  );
  return {
    reset: (now: number) => tracker.reset(now),
    read() {
      // Entries still queued would be lost when the page goes.
      for (const o of observers) o.take();
      return tracker.read();
    },
  };
}

export function bootAnalytics(): void {
  if (booted) return;
  booted = true;

  let sender: Sender | null = null;
  let path: string | null = null;
  let visibleMs = 0;
  let visibleSince: number | null = null;
  let scrolled = 0;
  let scrollFrame = 0;
  const vitals = watchVitals();
  // Before the listeners below: a page that goes ends its view, and this reading belongs to it.
  watchCityLoad((reading) => sender?.city(reading));
  const readScroll = () => {
    scrollFrame = 0;
    const height = document.documentElement.scrollHeight;
    scrolled = Math.max(scrolled, scrollFraction(scrollY, innerHeight, height));
  };

  const startClock = () => {
    visibleMs = 0;
    visibleSince = document.visibilityState === 'visible' ? performance.now() : null;
  };
  const elapsed = () => visibleMs + (visibleSince === null ? 0 : performance.now() - visibleSince);

  const leave = () => {
    if (!sender || path === null) return;
    readScroll();
    sender.leave(elapsed(), vitals.read(), scrolled);
    visibleMs = 0;
    visibleSince = null;
  };

  const onAddress = (firstLoad: boolean) => {
    if (location.pathname === path) return;
    leave();
    path = location.pathname;
    // The first view keeps shifts buffered from before boot; later ones start now.
    vitals.reset(firstLoad ? 0 : performance.now());
    if (!allowed()) {
      sender = null;
      return;
    }
    sender ??= createSender({ send, storage: localStorage, session: sessionStorage, makeId });
    sender.pageView(
      path,
      firstLoad ? document.referrer : '',
      innerWidth,
      innerHeight,
      firstLoad ? utmOf(location.search) : null,
      screen.width,
    );
    // 404.astro marks itself, so a missing page is counted against the address asked for.
    if (document.querySelector('[data-not-found]')) sender.error('notfound');
    // Sent now, not with the leave: a closing tab can lose its last beacon, and the view matters most.
    sender.flush();
    startClock();
    scrolled = 0;
    requestAnimationFrame(readScroll);
    if (firstLoad) reportSpeed(sender);
  };

  document.addEventListener(
    'click',
    (e) => {
      if (!sender) return;
      const height = Math.max(document.documentElement.scrollHeight, innerHeight);
      sender.click(e.clientX / innerWidth, (scrollY + e.clientY) / height);
      const link = (e.target as Element | null)?.closest<HTMLAnchorElement>('a[href]');
      if (!link) return;
      const named = link.closest(`[${TRACK_ATTR}]`)?.getAttribute(TRACK_ATTR);
      const kind = isActKind(named)
        ? named
        : classifyLink(link.getAttribute('href') ?? '', location.origin, location.pathname);
      if (kind) sender.act(kind);
    },
    { capture: true, passive: true },
  );
  addEventListener(
    'scroll',
    () => {
      if (sender && !scrollFrame) scrollFrame = requestAnimationFrame(readScroll);
    },
    { passive: true },
  );
  // Only that something failed, and on which page: never the message, which may hold data.
  addEventListener('error', (e) => {
    if (e instanceof ErrorEvent) sender?.error('js');
  });
  addEventListener('unhandledrejection', () => sender?.error('js'));
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      if (visibleSince !== null) visibleMs += performance.now() - visibleSince;
      visibleSince = null;
      sender?.flush();
    } else if (path !== null) {
      visibleSince = performance.now();
    }
  });
  addEventListener('pagehide', leave);
  document.addEventListener('astro:before-preparation', leave);
  document.addEventListener('astro:page-load', () => onAddress(false));
  addEventListener('popstate', () => onAddress(false));
  onAddress(true);
}

/** Time to first byte now; the largest paint once the page settles (full loads only). */
function reportSpeed(sender: Sender): void {
  const nav = performance.getEntriesByType('navigation')[0] as
    PerformanceNavigationTiming | undefined;
  const ttfb = nav?.responseStart ?? 0;
  let lcp = 0;
  let done = false;
  const finish = () => {
    if (done) return;
    done = true;
    sender.speed(ttfb, lcp || undefined);
  };
  try {
    new PerformanceObserver((list) => {
      const last = list.getEntries().at(-1);
      if (last) lcp = last.startTime;
    }).observe({ type: 'largest-contentful-paint', buffered: true });
  } catch {
    // No LCP support: time to first byte only.
  }
  addEventListener('pagehide', finish, { once: true });
  setTimeout(finish, 10_000);
}

/** The control on /privacy: shows the current choice and switches it. Survives page swaps. */
export function bootPrivacyChoice(): void {
  const render = () => {
    const state = document.querySelector<HTMLElement>('[data-privacy-state]');
    const toggle = document.querySelector<HTMLElement>('[data-privacy-toggle]');
    if (!state || !toggle) return;
    const yes = consentOf(localStorage) === 'yes';
    state.textContent = yes ? 'Counting return visits' : 'Not counting return visits';
    const label = toggle.querySelector('.btn__label') ?? toggle;
    label.textContent = yes ? 'Stop counting return visits' : 'Count my return visits';
  };
  if (!privacyBooted) {
    privacyBooted = true;
    document.addEventListener('click', (e) => {
      if (!(e.target as Element | null)?.closest('[data-privacy-toggle]')) return;
      setConsent(localStorage, consentOf(localStorage) !== 'yes', makeId);
      render();
      refreshBar();
    });
    document.addEventListener('astro:page-load', render);
  }
  render();
}
