/**
 * Test helpers for behaviors: a controllable matchMedia and a global listener tracker that proves
 * a cleanup removed everything its attach added.
 */
import { vi } from 'vitest';

type MqListener = (e: MediaQueryListEvent) => void;

/** Install a matchMedia whose answers come from `state` (query substring → boolean). */
export function stubMatchMedia(state: { reduced?: boolean; finePointer?: boolean } = {}) {
  const listeners = new Map<string, Set<MqListener>>();
  const evaluate = (q: string) =>
    q.includes('prefers-reduced-motion')
      ? Boolean(state.reduced)
      : q.includes('pointer: fine')
        ? state.finePointer !== false
        : false;
  const mm = vi.fn((q: string) => {
    const set = listeners.get(q) ?? new Set<MqListener>();
    listeners.set(q, set);
    return {
      get matches() {
        return evaluate(q);
      },
      media: q,
      onchange: null,
      addEventListener: (_: string, l: MqListener) => set.add(l),
      removeEventListener: (_: string, l: MqListener) => set.delete(l),
      addListener: (l: MqListener) => set.add(l),
      removeListener: (l: MqListener) => set.delete(l),
      dispatchEvent: () => true,
    } as unknown as MediaQueryList;
  });
  vi.stubGlobal('matchMedia', mm);
  window.matchMedia = mm as unknown as typeof window.matchMedia;
  return {
    /** Flip a preference and notify subscribers. */
    set(next: { reduced?: boolean; finePointer?: boolean }) {
      Object.assign(state, next);
      for (const [q, set] of listeners) {
        set.forEach((l) => l({ matches: evaluate(q), media: q } as MediaQueryListEvent));
      }
    },
    listenerCount: () => [...listeners.values()].reduce((n, s) => n + s.size, 0),
  };
}

/** Count listeners added minus removed on any EventTarget while active. */
export function trackListeners() {
  const live = new Set<string>();
  const ids = new WeakMap<object, number>();
  let next = 0;
  const id = (o: object) => {
    if (!ids.has(o)) ids.set(o, next++);
    return ids.get(o)!;
  };
  const key = (
    t: EventTarget,
    type: string,
    l: EventListenerOrEventListenerObject | null,
    o?: boolean | EventListenerOptions,
  ) => `${id(t)}|${type}|${l ? id(l) : 'null'}|${typeof o === 'boolean' ? o : Boolean(o?.capture)}`;
  const proto = EventTarget.prototype;
  const add = proto.addEventListener;
  const remove = proto.removeEventListener;
  proto.addEventListener = function (type, l, o) {
    if (l) live.add(key(this, type, l, o));
    return add.call(this, type, l, o);
  };
  proto.removeEventListener = function (type, l, o) {
    live.delete(key(this, type, l, o));
    return remove.call(this, type, l, o);
  };
  return {
    count: () => live.size,
    restore() {
      proto.addEventListener = add;
      proto.removeEventListener = remove;
    },
  };
}

/** Minimal IntersectionObserver stub; `trigger(el, true)` simulates entering the viewport. */
export function stubIntersectionObserver() {
  const observers = new Set<{
    cb: IntersectionObserverCallback;
    els: Set<Element>;
    self: IntersectionObserver;
  }>();
  class IO {
    private rec: {
      cb: IntersectionObserverCallback;
      els: Set<Element>;
      self: IntersectionObserver;
    };
    constructor(cb: IntersectionObserverCallback) {
      this.rec = { cb, els: new Set(), self: this as unknown as IntersectionObserver };
      observers.add(this.rec);
    }
    observe(el: Element) {
      this.rec.els.add(el);
    }
    unobserve(el: Element) {
      this.rec.els.delete(el);
    }
    disconnect() {
      this.rec.els.clear();
      observers.delete(this.rec);
    }
    takeRecords() {
      return [];
    }
  }
  vi.stubGlobal('IntersectionObserver', IO);
  return {
    trigger(el: Element, isIntersecting: boolean) {
      for (const o of [...observers]) {
        if (o.els.has(el)) {
          o.cb(
            [
              {
                target: el,
                isIntersecting,
                intersectionRatio: isIntersecting ? 1 : 0,
              } as IntersectionObserverEntry,
            ],
            o.self,
          );
        }
      }
    },
    active: () => observers.size,
  };
}
