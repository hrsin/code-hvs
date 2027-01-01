import { useSyncExternalStore } from 'react';
import { media, NARROW } from '@core/city/media';

const narrow = media(NARROW);
const listen = (tell: () => void) => {
  narrow.addEventListener('change', tell);
  return () => narrow.removeEventListener('change', tell);
};

/** Is there room beside the panels? Where there is not, the city's signs run off the screen. */
export const useWide = (): boolean => useSyncExternalStore(listen, () => !narrow.matches);
