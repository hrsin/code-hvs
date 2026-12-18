/**
 * Per-view INP and CLS accumulation (ADR-078), framework-free. The browser adapter feeds it
 * performance entries. A vital the browser can't measure is left out of `read()`; a supported CLS
 * with no shift reads 0, so good pages count as good.
 */
interface EventEntry {
  duration: number;
  interactionId?: number;
  startTime: number;
}
interface ShiftEntry {
  value: number;
  hadRecentInput: boolean;
  startTime: number;
}

export function createVitalsTracker(opts: { clsSupported: boolean; inpSupported: boolean }) {
  let since = 0;
  let inp: number | undefined;
  let cls = opts.clsSupported ? 0 : undefined;

  return {
    addEvents(entries: readonly EventEntry[]): void {
      if (!opts.inpSupported) return;
      for (const e of entries) {
        // The click that navigated here belongs to the previous view.
        if (e.startTime < since || !e.interactionId) continue;
        inp = Math.max(inp ?? 0, e.duration);
      }
    },
    addShifts(entries: readonly ShiftEntry[]): void {
      if (!opts.clsSupported) return;
      for (const e of entries) {
        if (e.startTime < since || e.hadRecentInput) continue;
        cls = (cls ?? 0) + e.value;
      }
    },
    /** A new view begins at `now` (performance.now()); earlier entries are ignored. */
    reset(now: number): void {
      since = now;
      inp = undefined;
      cls = opts.clsSupported ? 0 : undefined;
    },
    read(): { inp?: number; cls?: number } {
      return { ...(inp !== undefined ? { inp } : {}), ...(cls !== undefined ? { cls } : {}) };
    },
  };
}
