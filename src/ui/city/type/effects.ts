import {
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  createContext,
  type RefObject,
} from 'react';
import { media } from '@core/city/media';

// What the moving words share: when to play, and the effects that write straight to an element.
// The components are in Words.tsx (the city) and PageWords.tsx (the pages over it). See docs/text-motion.md.

export const still = media('(prefers-reduced-motion: reduce)');
export const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
export const ramp = (a: number, b: number, v: number) => {
  const k = clamp01((v - a) / (b - a));
  return k * k * (3 - 2 * k);
};

/** True while the section the words stand in is on screen: they play when it turns true, and reset when it turns false. */
export const Arrived = createContext(false);
export const useArrived = () => useContext(Arrived);

/** The page's first screen came with the HTML (ADR-106): what stands in it stays as it is when the app takes over. */
export const served = { now: false };

/** A first visit still at its first words: they stood there as the gates opened (ADR-138), and do not come in by themselves. */
export const came = (): boolean => 'came' in document.documentElement.dataset;

/** True for words the visitor was reading before the app came: they do not come in again. */
export function useServed(ref: RefObject<HTMLElement | null>): boolean {
  const [there, setThere] = useState(false);
  useLayoutEffect(() => {
    if (served.now && ref.current!.getBoundingClientRect().top < innerHeight) setThere(true);
  }, [ref]);
  return there;
}

/** True once the element has come into view. */
export function useSeen(ref: RefObject<HTMLElement | null>, margin = '0px 0px -10% 0px'): boolean {
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const io = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        setSeen(true);
        io.disconnect();
      },
      { rootMargin: margin },
    );
    io.observe(ref.current!);
    return () => io.disconnect();
  }, [ref, margin]);
  return seen;
}

export const HIDDEN = 'inset(50%)';

/**
 * Prints an element onto a pixel grid: square cells fill in, roughly left to right, and then the clip is gone.
 * Returns a function that stops it and leaves the element shown.
 */
export function print(el: HTMLElement, { cell = 8, ms = 560, delay = 0 } = {}): () => void {
  if (still.matches) {
    el.style.clipPath = '';
    return () => {};
  }
  const cols = Math.ceil(el.offsetWidth / cell) + 2;
  const pad = Math.ceil((el.offsetHeight * 0.25) / cell); // letters reach past a tight line
  const rows = Math.ceil(el.offsetHeight / cell) + pad * 2;
  const when = Float32Array.from(
    { length: cols * rows },
    (_, i) => ((i % cols) / cols) * 0.62 + Math.random() * 0.38,
  );
  let raf = 0;
  let shown = -1;
  const start = performance.now() + delay;
  el.style.clipPath = HIDDEN;
  const end = () => {
    cancelAnimationFrame(raf);
    el.style.clipPath = '';
    el.removeAttribute('data-printing');
  };
  const frame = (now: number) => {
    const p = (now - start) / ms;
    if (p >= 1) return end();
    raf = requestAnimationFrame(frame);
    const step = Math.floor(p * 22); // in visible steps, like a sign refreshing
    if (p < 0 || step === shown) return;
    shown = step;
    el.setAttribute('data-printing', '');
    let d = '';
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const from = x;
        while (x < cols && when[y * cols + x] < p) x++;
        if (x > from)
          d += `M${(from - 1) * cell} ${(y - pad) * cell}h${(x - from) * cell}v${cell}h${(from - x) * cell}z`;
      }
    }
    el.style.clipPath = d ? `path('${d}')` : HIDDEN;
  };
  raf = requestAnimationFrame(frame);
  return end;
}

const GLYPHS = '01<>/\\[]{}#=+*_%$';
/** Scrambles an element's text and resolves it from the left. */
export function scramble(el: HTMLElement, text: string, ms = 620): () => void {
  if (still.matches) return () => {};
  let raf = 0;
  let last = 0;
  const start = performance.now();
  el.style.display = 'inline-block';
  el.style.whiteSpace = 'nowrap';
  el.style.width = `${el.offsetWidth}px`; // nothing beside it moves
  const end = () => {
    cancelAnimationFrame(raf);
    el.textContent = text;
    el.style.width = el.style.display = el.style.whiteSpace = '';
  };
  const frame = (now: number) => {
    const p = (now - start) / ms;
    if (p >= 1) return end();
    raf = requestAnimationFrame(frame);
    if (now - last < 40) return;
    last = now;
    const done = Math.floor(p * text.length);
    el.textContent =
      text.slice(0, done) +
      Array.from(text.slice(done), (c) =>
        /[\s@.]/.test(c) ? c : GLYPHS[(Math.random() * GLYPHS.length) | 0],
      ).join('');
  };
  raf = requestAnimationFrame(frame);
  return end;
}

/** Lights words one after another: p 0 … 1 across them all. */
export function fill(words: ArrayLike<HTMLElement>, p: number, dim = 0.2): void {
  const n = words.length;
  for (let i = 0; i < n; i++)
    words[i].style.opacity = (dim + (1 - dim) * clamp01(p * (n + 1) - i)).toFixed(3);
}

/** Calls fn as the page the element stands on scrolls, with a smoothed speed (px per ms) that settles to 0. */
export function onPageScroll(
  el: HTMLElement,
  fn: (box: DOMRect, speed: number) => void,
): () => void {
  const page = el.closest<HTMLElement>('.about')!;
  let raf = 0;
  let speed = 0;
  let top = page.scrollTop;
  let then = 0;
  const frame = (now: number) => {
    const dt = then ? Math.min(64, Math.max(1, now - then)) : 16;
    then = now;
    speed += ((page.scrollTop - top) / dt - speed) * Math.min(1, dt / 90);
    top = page.scrollTop;
    fn(el.getBoundingClientRect(), speed);
    if (Math.abs(speed) > 0.004) raf = requestAnimationFrame(frame);
    else raf = then = speed = 0;
  };
  const ask = () => void (raf ||= requestAnimationFrame(frame));
  ask();
  page.addEventListener('scroll', ask, { passive: true });
  addEventListener('resize', ask);
  return () => {
    cancelAnimationFrame(raf);
    page.removeEventListener('scroll', ask);
    removeEventListener('resize', ask);
  };
}

/** Keeps a running effect so a new one, or leaving, ends it. */
export function useRunning() {
  const stop = useRef<() => void>(() => {});
  useEffect(() => () => stop.current(), []);
  return (next: () => void) => {
    stop.current();
    stop.current = next;
  };
}
