/**
 * Placeholder look for the phase-05 test scene, derived from the design tokens so the engine
 * proof matches the site palette. Phase 06 replaces it with `neonMegacity.ts`.
 */
import { tokens } from '@design/generated/tokens';
import type { HexColor, SceneTheme } from '../types';

const c = (v: string) => v as HexColor;

export const testTheme: SceneTheme = {
  id: 'test',
  background: c(tokens.color.bg),
  fog: { color: c(tokens.color.bg), density: 0.035 },
  ambient: { color: c(tokens.color.text), intensity: 0.25 },
  key: { color: c(tokens.color.amber), intensity: 1.2, position: [6, 10, 4] },
  palette: {
    primary: c(tokens.color.primary),
    accent: c(tokens.color.accent),
    amber: c(tokens.color.amber),
    neutral: c(tokens.color['border-strong']),
  },
  exposure: 1,
  postfx: {
    bloom: { strength: 1.1, radius: 0.5, threshold: 0 },
    vignette: 0.35,
    grain: 0.04,
    chromaticAberration: 0.0015,
  },
};
