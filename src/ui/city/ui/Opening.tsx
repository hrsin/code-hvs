import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ARRIVED_KEY } from '@core/city/arrival';
import { copy } from '@core/city/content';
import { runGates } from '@core/city/opening/gates';
import { TEMPO, TEMPO_TOUCH } from '@core/city/opening/tempo';
import { hasFinePointer } from '@core/utils/media';
import { SignAction } from './sign/SignAction';
import './opening.css';

/** keys that do nothing alone */
const LONE = new Set(['Control', 'Shift', 'Alt', 'Meta', 'CapsLock']);

/** The page's headline, where the name on the gates goes. */
const home = () => {
  const headline = document.querySelector<HTMLElement>('#hero .headline');
  return (
    headline && {
      headline,
      lines: [...headline.querySelectorAll<HTMLElement>('.headline__line')],
    }
  );
};

type Props = {
  /** 0..1 of the city that is there */
  progress: number;
  /** what is being done for it: a key of `copy.gates.stages` */
  stage: string;
  ready: boolean;
  /** metres to stand the camera behind its place */
  onBack: (metres: number) => void;
  /** the page takes over */
  onOver: () => void;
};

/**
 * A first visit begins before the gates of the city (ADR-138). They came with the page (Gates.astro); this lights them as
 * the city loads, and opens them when it is there. Any key, wheel, click or touch opens them at once.
 * On touch devices they do not wait for the city, and are open in under a second (ADR-110).
 */
export function Opening({ progress, stage, ready, onBack, onOver }: Props) {
  const now = useRef({ progress, ready, onBack, onOver });
  now.current = { progress, ready, onBack, onOver };
  const [quick] = useState(() => !hasFinePointer()); // over before anyone could press Skip
  const open = useRef(() => {});
  const [gone, setGone] = useState(false); // the words and the button leave as the leaves move
  const stages: Record<string, string> = copy.gates.stages;

  // said once the place for it is there: a screen reader leaves out what comes along with it
  const [said, setSaid] = useState('');
  useEffect(() => setSaid(copy.gates.said), []);

  useLayoutEffect(() => {
    const { dataset } = document.documentElement;
    dataset.opening = '';
    try {
      sessionStorage.setItem(ARRIVED_KEY, '1');
    } catch {
      /* storage blocked: then they were not shown either (arrival.ts) */
    }
    const gates = document.getElementById('gates')!;
    const run = runGates(gates, {
      tempo: quick ? TEMPO_TOUCH : TEMPO,
      read: () => now.current,
      home,
      back: (m) => now.current.onBack(m),
      parting: () => {
        delete dataset.opening;
        setGone(true);
      },
      over: () => now.current.onOver(),
    });
    open.current = run.open;

    // Whoever wants to get on, gets on. What opens the gates is spent on that: behind them a key would fly the city, and
    // the wheel would move the page away from under the name.
    const spend = (e: Event) => {
      if (e.cancelable) e.preventDefault();
      e.stopImmediatePropagation();
      run.open();
    };
    const key = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || LONE.has(e.key)) return; // the browser's, or a screen reader's
      if ((e.target as Element | null)?.closest?.('.opening') && ['Enter', ' '].includes(e.key))
        return; // the button's own
      if (e.key === 'Tab') run.open();
      else spend(e);
    };
    const on = { capture: true, passive: false } as const;
    addEventListener('keydown', key, true);
    addEventListener('wheel', spend, on);
    addEventListener('touchmove', spend, on);
    gates.addEventListener('pointerdown', run.open);
    return () => {
      run.dispose();
      delete dataset.opening;
      delete dataset.arrive;
      removeEventListener('keydown', key, true);
      removeEventListener('wheel', spend, on);
      removeEventListener('touchmove', spend, on);
    };
  }, [quick]);

  return (
    <div className="opening" data-gone={gone || undefined} inert={gone}>
      <p className="visually-hidden" role="status">
        {said}
      </p>
      {!quick && (
        <>
          <p className="opening__stage" aria-hidden="true">
            {/* a new line comes in, and does not jump */}
            <span key={stage}>{stages[stage]}</span>
          </p>
          <SignAction
            label={copy.gates.skip}
            name={copy.gates.skipName}
            onClick={() => open.current()}
          />
        </>
      )}
    </div>
  );
}
