import { useEffect } from 'react';

/** s without a hand on anything after which the controls step back */
const REST = 5;
const SIGNS = ['pointermove', 'pointerdown', 'wheel', 'keydown', 'focusin', 'touchstart'] as const;

/** Marks <html data-idle> while nobody touches anything, so the controls can leave the view to the city (live.css). */
export function useIdle(on: boolean): void {
  useEffect(() => {
    if (!on) return;
    const root = document.documentElement;
    let timer = 0;
    const stir = () => {
      clearTimeout(timer);
      root.removeAttribute('data-idle');
      timer = window.setTimeout(() => root.setAttribute('data-idle', ''), REST * 1000);
    };
    stir();
    SIGNS.forEach((s) => addEventListener(s, stir, { passive: true }));
    return () => {
      clearTimeout(timer);
      root.removeAttribute('data-idle');
      SIGNS.forEach((s) => removeEventListener(s, stir));
    };
  }, [on]);
}
