import { useLayoutEffect, useRef, useState } from 'react';
import { copy } from '@core/city/content';
import type { Doubt, EngineHandle } from '@core/city/engine/Engine';
import { usePlayFrame } from './store';

/** Asked before a flight or a photograph where the city may run badly, or was found to (ADR-147). */
export function AskPanel({ engine }: { engine: EngineHandle }) {
  const [why, setWhy] = useState<Doubt | null>(null);
  usePlayFrame((i) => setWhy(i.ask ?? null));
  return why && <Question key={why} why={why} engine={engine} />;
}

/**
 * The browser's own dialog: it takes the focus and gives it back, keeps the rest of the page out of reach, and Escape
 * closes it. The page does not scroll under it (camera/scroll.ts).
 */
function Question({ why, engine }: { why: Doubt; engine: EngineHandle }) {
  const box = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const el = box.current!;
    el.showModal();
    return () => el.close(); // while it is still on the page, or the focus would be lost
  }, []);
  const { title, text } = copy.flying[why];
  return (
    <dialog
      ref={box}
      className="ask sign"
      role="alertdialog"
      aria-labelledby="ask-title"
      aria-describedby="ask-text"
      data-ui
      onCancel={(e) => {
        e.preventDefault(); // it goes when the engine says so
        engine.leave();
      }}
      onKeyDown={(e) => e.stopPropagation()} // the page's own keys would move the film
    >
      <h2 id="ask-title" className="ask__title">
        {title}
      </h2>
      <p id="ask-text" className="ask__text">
        {text}
      </p>
      <div className="play__row">
        <button type="button" className="chip is-main" onClick={() => engine.anyway?.()}>
          {copy.flying.anyway}
        </button>
        <button type="button" className="chip" onClick={() => engine.leave()}>
          {copy.flying.stay}
        </button>
      </div>
    </dialog>
  );
}
