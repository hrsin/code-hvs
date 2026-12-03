/**
 * Primary look (Brief §4): night megacity from a rooftop command deck. Teal/magenta neon from
 * the design tokens, an amber dust haze on the horizon, a ringed singularity low in the sky.
 */
import { tokens } from '@design/generated/tokens';
import type { HexColor, SceneTheme } from './types';

const t = (v: string) => v as HexColor;
const { color } = tokens;

export const neonMegacity: SceneTheme = {
  id: 'neonMegacity',
  background: t(color.bg),
  sky: {
    zenith: '#03040a',
    horizon: '#1a1420',
    band: '#8a4214',
    bandWidth: 0.09,
    stars: 0.55,
  },
  fog: { color: '#1b1418', density: 0.0042 },
  haze: { color: '#d07a2a', strength: 0.32 },
  ambient: { color: t(color.text), intensity: 0.12 },
  hemi: { sky: '#3a4a7a', ground: '#3a1a10', intensity: 0.55 },
  key: { color: t(color.amber), intensity: 1.1, position: [-30, 40, -60] },
  palette: {
    primary: t(color.primary),
    accent: t(color.accent),
    amber: t(color.amber),
    success: t(color.success),
    danger: t(color.danger),
    neutral: t(color['border-strong']),
    ivory: '#e9e6df',
    iron: '#24262c',
    brass: '#a8813f',
    concrete: '#191b22',
  },
  neon: [t(color.primary), t(color.accent), t(color.amber), t(color.danger)],
  windows: { color: '#ffb35c', intensity: 0.85, lit: 0.32 },
  singularity: { disk: '#ff8a2c', core: '#ffe2b0', glow: 1.0, scale: 1 },
  particles: { color: '#9fb4d8', opacity: 0.4, rain: 1 },
  lightCones: { color: t(color.primary), intensity: 0.14 },
  exposure: 1,
  postfx: {
    bloom: { strength: 1.05, radius: 0.55, threshold: 0 },
    vignette: 0.42,
    grain: 0.045,
    chromaticAberration: 0.0015,
  },
};
