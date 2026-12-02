/**
 * Progress plumbing for the boot loader. A channel is a ProgressSource someone else feeds later
 * (the scene, which is imported lazily after first paint); `combineProgress` weights several
 * sources into one. Both are monotonic, so the bar never walks backwards.
 */
import type { ProgressSource } from './handle';

export interface ProgressChannel extends ProgressSource {
  set(value: number): void;
  /** Shortcut for `set(1)`: nothing (more) to wait for. */
  complete(): void;
  value(): number;
}

export function createProgressChannel(): ProgressChannel {
  const listeners = new Set<(p: number) => void>();
  let current = 0;
  const set = (v: number) => {
    const next = Math.min(1, Math.max(current, v));
    if (next === current) return;
    current = next;
    listeners.forEach((cb) => cb(current));
  };
  return {
    subscribe(cb) {
      listeners.add(cb);
      cb(current);
      return () => listeners.delete(cb);
    },
    set,
    complete: () => set(1),
    value: () => current,
  };
}

/** Weighted sum of sources; weights are normalised. */
export function combineProgress(
  parts: ReadonlyArray<readonly [ProgressSource, number]>,
): ProgressSource {
  return {
    subscribe(cb) {
      const values = parts.map(() => 0);
      const total = parts.reduce((s, [, w]) => s + Math.max(0, w), 0) || 1;
      let last = -1;
      const emit = () => {
        const v = parts.reduce((s, [, w], i) => s + Math.max(0, w) * values[i]!, 0) / total;
        if (v <= last) return;
        last = v;
        cb(v);
      };
      const offs = parts.map(([src], i) =>
        src.subscribe((p) => {
          values[i] = Math.max(values[i]!, p);
          emit();
        }),
      );
      emit();
      return () => offs.forEach((off) => off());
    },
  };
}
