import { Fragment, useEffect, useImperativeHandle, useLayoutEffect, useRef, type Ref } from 'react';
import { came, HIDDEN, print, scramble, served, still, useRunning } from './effects';
import './words.css';

export interface PrintHandle {
  again(): void;
}

interface PrintProps {
  text: string;
  /** plays when this turns true, hides the words again when it turns false */
  play: boolean;
  /** px: the size of the grid's squares */
  cell?: number;
  /** ms before the first word */
  delay?: number;
  /** plays all of it again, for a trigger wider than the words themselves */
  ref?: Ref<PrintHandle>;
}

/** Words that print onto a pixel grid one after another; pointing at one prints it again. */
export function Print({ text, play, cell, delay = 0, ref }: PrintProps) {
  const box = useRef<HTMLSpanElement>(null);
  const running = useRef(new Map<Element, () => void>());
  const words = () => [...box.current!.querySelectorAll<HTMLElement>('.print__ink')];
  const run = (el: HTMLElement, ms: number, wait: number) => {
    running.current.get(el)?.();
    running.current.set(el, print(el, { cell, ms, delay: wait }));
  };

  useLayoutEffect(() => {
    if (play && served.now) return; // being read already
    if (play) words().forEach((el, i) => run(el, 560, delay + i * 85));
    else if (!still.matches) words().forEach((el) => (el.style.clipPath = HIDDEN));
    const all = running.current;
    return () => {
      all.forEach((stop) => stop());
      all.clear();
    };
  }, [play, text]);
  useImperativeHandle(ref, () => ({
    again: () => play && words().forEach((el, i) => run(el, 380, i * 50)),
  }));

  return (
    <span ref={box}>
      {text.split(' ').map((w, i) => (
        <Fragment key={i}>
          {i > 0 && ' '}
          {/* the outer box takes the pointer: the inner one is clipped away as it prints */}
          <span
            className="print"
            onPointerEnter={(e) =>
              play &&
              e.pointerType === 'mouse' &&
              run(e.currentTarget.firstElementChild as HTMLElement, 380, 0)
            }
          >
            <span className="print__ink">{w}</span>
          </span>
        </Fragment>
      ))}
    </span>
  );
}

/** A line typed out one letter at a time behind a block caret. It holds its full size from the start. */
export function Typed({
  text,
  play,
  delay = 0,
  pace = 22,
}: {
  text: string;
  play: boolean;
  delay?: number;
  pace?: number;
}) {
  const shown = useRef<HTMLSpanElement>(null);
  const rest = useRef<HTMLSpanElement>(null);
  const caret = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const at = (n: number) => {
      shown.current!.textContent = text.slice(0, n);
      rest.current!.textContent = text.slice(n);
    };
    caret.current!.hidden = true;
    if (still.matches || came()) return at(text.length);
    at(0);
    if (!play) return;
    let raf = 0;
    let n = -1;
    const start = performance.now() + delay;
    const frame = (now: number) => {
      const next = Math.min(text.length, Math.floor((now - start) / pace));
      if (next >= 0 && next !== n) {
        at((n = next));
        caret.current!.hidden = false;
      }
      // the caret blinks on for a moment after the last letter
      if (now - start > text.length * pace + 1400) caret.current!.hidden = true;
      else raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [text, play, delay, pace]);
  return (
    <span>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">
        <span ref={shown} />
        <span ref={caret} className="caret" hidden />
        <span ref={rest} className="typed__rest" />
      </span>
    </span>
  );
}

/** Figures whose digits roll round to their value, like a counter; anything else in the text stays put. */
export function Roll({ text, play, ref }: { text: string; play: boolean; ref?: Ref<PrintHandle> }) {
  const box = useRef<HTMLSpanElement>(null);
  useImperativeHandle(ref, () => ({
    again: () => {
      const el = box.current!;
      el.dataset.play = 'false';
      void el.offsetWidth; // apply the start before the roll
      el.dataset.play = String(play);
    },
  }));
  let digit = 0;
  return (
    <span className="roll">
      <span className="sr-only">{text}</span>
      <span ref={box} className="roll__row" data-play={play} aria-hidden="true">
        {Array.from(text, (c, i) =>
          /\d/.test(c) ? (
            <span
              key={i}
              className="roll__digit"
              style={{ '--to': `${(Number(c) + 10) * -5}%`, '--i': digit++ } as React.CSSProperties}
            >
              <span className="roll__size">{c}</span>
              <span className="roll__strip">
                {Array.from({ length: 20 }, (_, n) => (
                  <span key={n}>{n % 10}</span>
                ))}
              </span>
            </span>
          ) : (
            <span key={i}>{c}</span>
          ),
        )}
      </span>
    </span>
  );
}

/** Text that scrambles and resolves when `again` is called (by whatever is pointed at or focused). */
export function Scramble({ text, ref }: { text: string; ref: Ref<PrintHandle> }) {
  const el = useRef<HTMLSpanElement>(null);
  const run = useRunning();
  useImperativeHandle(ref, () => ({ again: () => run(scramble(el.current!, text)) }));
  useEffect(() => void (el.current!.textContent = text), [text]);
  return <span ref={el} />;
}
