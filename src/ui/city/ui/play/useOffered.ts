import { hasFinePointer } from '@core/utils/media';
import { useEngine } from '../scene';
import { useWide } from '../useWide';
import { useTooSlow } from './store';

/**
 * Are flying and photographing offered? For now only on a computer: not with a finger, and not where the page has a
 * phone's layout (the owner's call, ADR-102). Their controls for touch are still in place: to offer them again, answer
 * true here and give the buttons (`.offer`) a place in the phone's layout.
 */
export function useOffered(): boolean {
  const wide = useWide();
  const slow = useTooSlow();
  // nor where the 3D city was tried and is too slow (ADR-137)
  const grounded = useEngine()?.grounded;
  return wide && hasFinePointer() && !slow && !grounded;
}
