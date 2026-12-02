/**
 * Shared shape of every motion preset: a promise that settles when the motion ends (it always
 * resolves, also when killed, so awaiting code never hangs) and a `kill()` that stops the motion
 * and leaves its elements in a safe, visible-content state.
 */
import { tokens } from '@design/generated/tokens';

export interface MotionHandle {
  finished: Promise<void>;
  kill(): void;
}

/** Feeds loading progress 0–1. Returns an unsubscribe function. */
export interface ProgressSource {
  subscribe(cb: (progress: number) => void): () => void;
}

/** Wrap a timeline. `onKill` restores a safe state; it runs before the promise resolves. */
export function fromTimeline(tl: gsap.core.Timeline, onKill?: () => void): MotionHandle {
  let resolve!: () => void;
  let settled = false;
  const finished = new Promise<void>((r) => (resolve = r));
  const settle = () => {
    if (settled) return;
    settled = true;
    resolve();
  };
  tl.eventCallback('onComplete', settle);
  return {
    finished,
    kill: () => {
      if (settled) return;
      tl.kill();
      onKill?.();
      settle();
    },
  };
}

/** An already-finished handle (no-op motions, missing elements). */
export function settledHandle(): MotionHandle {
  return { finished: Promise.resolve(), kill: () => {} };
}

/** A spacing token (rem) in px, honouring the user's root font size. */
export function spacePx(key: keyof typeof tokens.space): number {
  const rem = parseFloat(tokens.space[key]);
  const root =
    typeof document !== 'undefined'
      ? parseFloat(getComputedStyle(document.documentElement).fontSize) || 16
      : 16;
  return Number.isFinite(rem) ? rem * root : 0;
}
