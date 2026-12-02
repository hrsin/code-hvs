/**
 * soundToggle: turns a <button> into the global sound mute switch for the `sound` behavior.
 * Mirrors the stored preference to `aria-pressed` and `data-sound` ('on' | 'off'), flips it on
 * click and stays in sync with any other toggle through SOUND_CHANGE_EVENT. Opts: none.
 */
import { isSoundEnabled, SOUND_CHANGE_EVENT, setSoundEnabled } from './sound';
import { noop, type Cleanup } from './types';

export const name = 'soundToggle';

export function attach(el: HTMLElement): Cleanup {
  if (!(el instanceof HTMLButtonElement)) return noop;
  const render = () => {
    const on = isSoundEnabled();
    el.setAttribute('aria-pressed', String(on));
    el.dataset.sound = on ? 'on' : 'off';
  };
  const onClick = () => setSoundEnabled(!isSoundEnabled());
  el.addEventListener('click', onClick);
  document.addEventListener(SOUND_CHANGE_EVENT, render);
  render();
  return () => {
    el.removeEventListener('click', onClick);
    document.removeEventListener(SOUND_CHANGE_EVENT, render);
  };
}
