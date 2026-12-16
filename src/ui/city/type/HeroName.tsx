import { useEffect, useLayoutEffect, useRef, type CSSProperties } from 'react';
import { HIDDEN, print, still } from './effects';

/**
 * The name on the first screen. It prints onto a pixel grid, and the outlined word fills with neon near the pointer.
 */
export function HeroName({ name, play }: { name: string; play: boolean }) {
  const h1 = useRef<HTMLHeadingElement>(null);

  useLayoutEffect(() => {
    const words = [...h1.current!.querySelectorAll<HTMLElement>('.hero__word')];
    if (!play) {
      if (!still.matches) words.forEach((w) => (w.style.clipPath = HIDDEN));
      return;
    }
    const cell = Math.max(6, Math.round(words[0].offsetHeight / 9));
    const stops = words.map((w, i) => print(w, { cell, ms: 900, delay: 150 + i * 320 }));
    return () => stops.forEach((s) => s());
  }, [play]);

  // The light in the outlined word: one pass across it after it prints, then wherever the pointer is.
  useEffect(() => {
    const word = h1.current!.lastElementChild as HTMLElement;
    if (!play || still.matches) return;
    const inks = [...word.querySelectorAll<HTMLElement>('.hero__letter')];
    const at = (x: number, y: number) => {
      const box = word.getBoundingClientRect();
      for (const el of inks) {
        el.style.setProperty('--x', `${(x - box.left - el.offsetLeft).toFixed(0)}px`);
        el.style.setProperty('--y', `${(y - box.top - el.offsetTop).toFixed(0)}px`);
      }
    };
    let raf = 0;
    const start = performance.now() + 1300;
    const pass = (now: number) => {
      const p = (now - start) / 1300;
      const box = word.getBoundingClientRect();
      if (p > 0) at(box.left - 250 + (box.width + 500) * p, box.top + box.height / 2);
      if (p < 1) raf = requestAnimationFrame(pass);
    };
    raf = requestAnimationFrame(pass);
    const move = (e: PointerEvent) => {
      if (performance.now() < start) return;
      cancelAnimationFrame(raf);
      at(e.clientX, e.clientY);
    };
    addEventListener('pointermove', move, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      removeEventListener('pointermove', move);
    };
  }, [play]);

  return (
    <h1 ref={h1} className="hero__name" aria-label={name}>
      {name.split(' ').map((w, i) => (
        <span key={i} className="hero__word" aria-hidden="true">
          {Array.from(w, (c, j) => (
            <span
              key={j}
              className="hero__letter"
              style={{ '--x': '-999px', '--y': '0px' } as CSSProperties}
            >
              {c}
            </span>
          ))}
        </span>
      ))}
    </h1>
  );
}
