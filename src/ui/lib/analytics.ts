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
  type Sender,
} from '@core/analytics/client';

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
    const blob = new Blob([body], { type: 'text/plain' });
    if (navigator.sendBeacon?.(ENDPOINT, blob)) return;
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

/**
 * Simplified per-view vitals (ADR-078): INP is the slowest interaction since the view began, CLS
 * the sum of layout shifts without recent input (not the session-window CLS). Browsers without
 * the observers report nothing.
 */
function watchVitals(): { reset(): void; read(): { inp?: number; cls?: number } } {
  let inp: number | undefined;
  let cls: number | undefined;
  const watch = (
    type: string,
    init: PerformanceObserverInit & { durationThreshold?: number },
    on: (e: PerformanceEntry) => void,
  ) => {
    try {
      new PerformanceObserver((list) => list.getEntries().forEach(on)).observe({ type, ...init });
    } catch {
      // Not supported here: this vital is simply not sent.
    }
  };
  watch('event', { durationThreshold: 40, buffered: false }, (e) => {
    const t = e as PerformanceEventTiming;
    if (t.interactionId) inp = Math.max(inp ?? 0, t.duration);
  });
  watch('layout-shift', { buffered: false }, (e) => {
    const s = e as PerformanceEntry & { value: number; hadRecentInput: boolean };
    if (!s.hadRecentInput) cls = (cls ?? 0) + s.value;
  });
  return {
    reset() {
      inp = undefined;
      cls = undefined;
    },
    read: () => ({ ...(inp !== undefined ? { inp } : {}), ...(cls !== undefined ? { cls } : {}) }),
  };
}

export function bootAnalytics(): void {
  if (booted) return;
  booted = true;

  let sender: Sender | null = null;
  let path: string | null = null;
  let visibleMs = 0;
  let visibleSince: number | null = null;
  const vitals = watchVitals();

  const startClock = () => {
    visibleMs = 0;
    visibleSince = document.visibilityState === 'visible' ? performance.now() : null;
  };
  const elapsed = () => visibleMs + (visibleSince === null ? 0 : performance.now() - visibleSince);

  const leave = () => {
    if (!sender || path === null) return;
    sender.leave(elapsed(), vitals.read());
    visibleMs = 0;
    visibleSince = null;
  };

  const onAddress = (firstLoad: boolean) => {
    if (location.pathname === path) return;
    leave();
    path = location.pathname;
    vitals.reset();
    if (!allowed()) {
      sender = null;
      return;
    }
    sender ??= createSender({ send, storage: localStorage, session: sessionStorage, makeId });
    sender.pageView(path, firstLoad ? document.referrer : '', innerWidth, innerHeight);
    // Sent now, not with the leave: a closing tab can lose its last beacon, and the view matters most.
    sender.flush();
    startClock();
    if (firstLoad) reportSpeed(sender);
  };

  document.addEventListener(
    'click',
    (e) => {
      if (!sender) return;
      const height = Math.max(document.documentElement.scrollHeight, innerHeight);
      sender.click(e.clientX / innerWidth, (scrollY + e.clientY) / height);
    },
    { capture: true, passive: true },
  );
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
