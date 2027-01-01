import { hasFinePointer } from '@core/utils/media';
import { useEngine } from '../scene';
import { useWide } from '../useWide';

/**
 * Are flying and photographing offered? For now only on a computer: not with a finger, and not where the page has a
 * phone's layout (the owner's call, ADR-102). Their controls for touch are still in place: to offer them again, answer
 * true here and give the buttons (`.offer`) a place in the phone's layout.
 */
export function useOffered(): boolean {
  const wide = useWide();
  // nor where there are no graphics to fly with: nobody misses a button they never saw (ADR-147)
  const grounded = useEngine()?.grounded;
  return wide && hasFinePointer() && !grounded;
}
