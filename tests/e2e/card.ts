/**
 * Is the 3D city drawn by a graphics card in these tests? On the owner's Windows computer it is, which is several times
 * quicker. CI has none and draws it in software; `E2E_SOFTWARE=1` does the same here (ADR-103).
 */
export const HAS_CARD =
  process.platform === 'win32' && !process.env.CI && !process.env.E2E_SOFTWARE;
