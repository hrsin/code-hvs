/** Can this computer fly, and should the page ask first? From what the browser says of it, without a test (ADR-147). */
import type { Doubt } from '../halcyon/play-types';
import { detectTier, type DeviceSignals, isSoftwareGpu } from '../quality';

/** No graphics to fly with. Someone who chose a `?quality=` gets what they chose, even drawn by the processor. */
export const cannotFly = (s: DeviceSignals, chosen: boolean): boolean =>
  !s.webgl2 || (isSoftwareGpu(s.gpu) && !chosen);

/** A weak or entry-level graphics chip, little memory or few cores. What the visitor prefers says nothing about that. */
export const isModest = (s: DeviceSignals): boolean =>
  detectTier({ ...s, saveData: false, reducedMotion: false, touch: false }) !== 'high';

const KEY = 'hvs:fly-anyway';
/** Until ADR-147 a computer that was too slow was not offered flying for a month. */
const OLD = 'hvs:too-slow-to-fly';

/** What the visitor has been told and wanted to fly all the same: for this visit they are not asked again. */
export class Consent {
  private given = new Set<Doubt>();
  private said: (() => void) | null = null;
  /** Its storage may be missing or refuse: then it holds until the page is left. */
  constructor(private store: Pick<Storage, 'getItem' | 'setItem'> | null) {
    try {
      for (const d of (store?.getItem(KEY) ?? '').split(','))
        if (d === 'modest' || d === 'slow') this.given.add(d);
    } catch {
      /* nothing is remembered */
    }
  }
  /** Whoever was told that it runs slowly knows the lesser thing too. */
  has(d: Doubt): boolean {
    return this.given.has(d) || this.given.has('slow');
  }
  /** Resolves once the visitor wants to fly all the same, and fails once `stop` says that they stay. `show` puts the question. */
  async ask(d: Doubt, stop: AbortSignal, show: () => void): Promise<void> {
    if (this.has(d)) return;
    await new Promise<void>((ok, no) => {
      this.said = ok;
      stop.addEventListener('abort', () => no(stop.reason as Error), { once: true });
      show();
    }).finally(() => (this.said = null));
    this.give(d);
  }
  /** "Fly anyway." */
  yes(): void {
    this.said?.();
  }
  private give(d: Doubt): void {
    this.given.add(d);
    try {
      this.store?.setItem(KEY, [...this.given].join());
    } catch {
      /* as above */
    }
  }
}

export const visitStore = (): Storage | null => {
  try {
    return sessionStorage;
  } catch {
    return null;
  }
};

export function forgetOldBan(store: Pick<Storage, 'removeItem'> | null): void {
  try {
    store?.removeItem(OLD);
  } catch {
    /* it does nothing any more */
  }
}
