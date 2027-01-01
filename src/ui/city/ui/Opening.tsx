import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ARRIVED_KEY } from '@core/city/arrival';
import { copy } from '@core/city/content';
import { runGates } from '@core/city/opening/gates';
import { TEMPO, TEMPO_TOUCH } from '@core/city/opening/tempo';
import { localStore } from '@core/city/sensors';
import { hasFinePointer } from '@core/utils/media';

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
  /** there is a picture of the city behind them, still or moving */
  ready: boolean;
  /** the page takes over */
  onOver: () => void;
};

/**
 * A first visit begins before the gates of the city (ADR-138). They came with the page (Gates.astro); this opens them as
 * soon as there is something to see behind them, and after 1.2 s in any case (ADR-146). Any key, wheel, click or touch
 * opens them at once.
 */
export function Opening({ ready, onOver }: Props) {
  const now = useRef({ ready, onOver });
  now.current = { ready, onOver };

  // said once the place for it is there: a screen reader leaves out what comes along with it
  const [said, setSaid] = useState('');
  useEffect(() => setSaid(copy.gates.said), []);

  useLayoutEffect(() => {
    const { dataset } = document.documentElement;
    dataset.opening = '';
    try {
      localStore()?.setItem(ARRIVED_KEY, String(Date.now()));
    } catch {
      /* storage full or blocked: then they are shown again, or were not shown at all (arrival.ts) */
    }
    const gates = document.getElementById('gates')!;
    const run = runGates(gates, {
      tempo: hasFinePointer() ? TEMPO : TEMPO_TOUCH,
      ready: () => now.current.ready,
      home,
      parting: () => void delete dataset.opening,
      over: () => now.current.onOver(),
    });

    // Whoever wants to get on, gets on. What opens the gates is spent on that: behind them a key would fly the city, and
    // the wheel would move the page away from under the name.
    const spend = (e: Event) => {
      if (e.cancelable) e.preventDefault();
      e.stopImmediatePropagation();
      run.open();
    };
    const key = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || LONE.has(e.key)) return; // the browser's, or a screen reader's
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
  }, []);

  return (
    <p className="visually-hidden opening" role="status">
      {said}
    </p>
  );
}
