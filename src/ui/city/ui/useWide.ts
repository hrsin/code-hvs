import { useSyncExternalStore } from 'react';
import { media } from '@core/city/media';

/** The opposite of the breakpoint at which the panels move to the foot of the page (styles.css). */
const narrow = media('(max-width: 760px), (max-aspect-ratio: 9/10)');
const listen = (tell: () => void) => {
  narrow.addEventListener('change', tell);
  return () => narrow.removeEventListener('change', tell);
};

/** Is there room beside the panels? Where there is not, the city's signs run off the screen. */
export const useWide = (): boolean => useSyncExternalStore(listen, () => !narrow.matches);
