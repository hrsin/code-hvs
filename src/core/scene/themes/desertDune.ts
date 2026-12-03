/**
 * Stub second look (Brief §4): amber desert dusk, lighter fog, the singularity dominant.
 * Exists to prove themes swap with one call; reachable only behind the `sceneThemeSwitcher` flag.
 */
import { tokens } from '@design/generated/tokens';
import type { HexColor, SceneTheme } from './types';

const t = (v: string) => v as HexColor;
const { color } = tokens;

export const desertDune: SceneTheme = {
  id: 'desertDune',
  background: '#1c0f0a',
  sky: {
    zenith: '#1a1030',
    horizon: '#a8552a',
    band: '#ffb062',
    bandWidth: 0.22,
    stars: 0.15,
  },
  fog: { color: '#7a4a2c', density: 0.0028 },
  haze: { color: '#ffb36b', strength: 0.55 },
  ambient: { color: '#ffd9b0', intensity: 0.3 },
  hemi: { sky: '#d08a55', ground: '#4a2412', intensity: 0.9 },
  key: { color: '#ffb36b', intensity: 1.8, position: [60, 25, -80] },
  palette: {
    primary: t(color.amber),
    accent: '#ff7a3d',
    amber: t(color.amber),
    success: t(color.success),
    danger: t(color.danger),
    neutral: '#5a4636',
    ivory: '#f2e6d4',
    iron: '#3a2c22',
    brass: '#c0924a',
    concrete: '#4a3326',
  },
  neon: [t(color.amber), '#ff7a3d', '#ffd08a', t(color.primary)],
  windows: { color: '#ffcf8a', intensity: 0.7, lit: 0.12 },
  singularity: { disk: '#ffc070', core: '#fffaf0', glow: 1.4, scale: 1.8 },
  particles: { color: '#e0a060', opacity: 0.5, rain: 0 },
  lightCones: { color: '#ffb36b', intensity: 0.08 },
  exposure: 1.15,
  postfx: {
    bloom: { strength: 0.8, radius: 0.7, threshold: 0 },
    vignette: 0.3,
    grain: 0.05,
    chromaticAberration: 0.001,
  },
};
