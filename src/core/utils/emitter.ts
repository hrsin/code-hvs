/**
 * A tiny typed event emitter. `Events` maps each event name to its payload type, so `on('x', cb)`
 * checks the callback against the payload and `emit('x', payload)` checks the payload.
 * Listener errors are isolated: one throwing listener never stops the others (it is reported via
 * `onError`, default console.error), because a broken UI callback must not freeze the 3D loop.
 */

export type Listener<T> = (payload: T) => void;

export interface Emitter<Events extends object> {
  /** Subscribe. Returns an unsubscribe function (calling it twice is harmless). */
  on<K extends keyof Events>(event: K, cb: Listener<Events[K]>): () => void;
  /** Subscribe for one emission only. */
  once<K extends keyof Events>(event: K, cb: Listener<Events[K]>): () => void;
  off<K extends keyof Events>(event: K, cb: Listener<Events[K]>): void;
  emit<K extends keyof Events>(event: K, payload: Events[K]): void;
  /** Number of listeners for one event, or for all events when omitted. */
  listenerCount(event?: keyof Events): number;
  /** Remove every listener (part of dispose). */
  clear(): void;
}

export interface EmitterOptions {
  onError?: (err: unknown, event: PropertyKey) => void;
}

export function createEmitter<Events extends object>(opts: EmitterOptions = {}): Emitter<Events> {
  const map = new Map<keyof Events, Set<Listener<never>>>();
  const onError =
    opts.onError ?? ((err, event) => console.error(`[emitter] ${String(event)}`, err));

  const off: Emitter<Events>['off'] = (event, cb) => {
    const set = map.get(event);
    if (!set) return;
    set.delete(cb as Listener<never>);
    if (set.size === 0) map.delete(event);
  };

  const on: Emitter<Events>['on'] = (event, cb) => {
    let set = map.get(event);
    if (!set) map.set(event, (set = new Set()));
    set.add(cb as Listener<never>);
    return () => off(event, cb);
  };

  return {
    on,
    off,
    once(event, cb) {
      const wrapped: typeof cb = (payload) => {
        off(event, wrapped);
        cb(payload);
      };
      return on(event, wrapped);
    },
    emit(event, payload) {
      const set = map.get(event);
      if (!set) return;
      // Copy so listeners that unsubscribe (or subscribe) during emit don't disturb this pass.
      for (const cb of [...set]) {
        try {
          (cb as Listener<typeof payload>)(payload);
        } catch (err) {
          onError(err, event);
        }
      }
    },
    listenerCount(event) {
      if (event !== undefined) return map.get(event)?.size ?? 0;
      let n = 0;
      for (const set of map.values()) n += set.size;
      return n;
    },
    clear() {
      map.clear();
    },
  };
}
