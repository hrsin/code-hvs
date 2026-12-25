import { useLayoutEffect, useRef } from 'react';
import { HIDDEN, print, still } from './effects';

/** The name on the first screen, a word to a line. It prints onto a pixel grid. */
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

  return (
    <h1 ref={h1} className="hero__name" aria-label={name}>
      {name.split(' ').map((w, i) => (
        <span key={i} className="hero__word" aria-hidden="true">
          {w}
        </span>
      ))}
    </h1>
  );
}
