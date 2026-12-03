/**
 * Theme registry and the pure maths behind `setTheme()` tweening. No three.js: `lerpTheme`
 * blends two plain theme objects field by field, so it is unit-tested without WebGL.
 */
import { desertDune } from './desertDune';
import { neonMegacity } from './neonMegacity';
import type { SceneTheme, ThemeId } from './types';

export { desertDune, neonMegacity };
export const DEFAULT_THEME = neonMegacity;

const THEMES: Readonly<Record<ThemeId, SceneTheme>> = { neonMegacity, desertDune };

/** Themes other than the default need the `sceneThemeSwitcher` flag (Brief §12). */
export function resolveTheme(
  theme: SceneTheme | ThemeId,
  switcherEnabled: boolean,
): SceneTheme | null {
  const t = typeof theme === 'string' ? THEMES[theme] : theme;
  if (!t) return null;
  if (t.id !== DEFAULT_THEME.id && !switcherEnabled) return null;
  return t;
}

const HEX = /^#[0-9a-f]{6}$/i;

function lerpHex(a: string, b: string, t: number): string {
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  let out = 0;
  for (const shift of [16, 8, 0]) {
    const ca = (pa >> shift) & 255;
    const cb = (pb >> shift) & 255;
    out |= Math.round(ca + (cb - ca) * t) << shift;
  }
  return `#${out.toString(16).padStart(6, '0')}`;
}

/**
 * Blend any two values of the same shape: numbers and `#rrggbb` colours interpolate, arrays and
 * objects recurse, anything else (ids, mismatched shapes) switches to `b` half-way.
 */
export function lerpValue<T>(a: T, b: T, t: number): T {
  if (t <= 0) return a;
  if (t >= 1) return b;
  if (typeof a === 'number' && typeof b === 'number') return (a + (b - a) * t) as T;
  if (typeof a === 'string' && typeof b === 'string' && HEX.test(a) && HEX.test(b))
    return lerpHex(a, b, t) as T;
  if (Array.isArray(a) && Array.isArray(b) && a.length === b.length)
    return a.map((v: unknown, i) => lerpValue(v, b[i], t)) as T;
  if (a && b && typeof a === 'object' && typeof b === 'object' && !Array.isArray(a)) {
    const out: Record<string, unknown> = {};
    for (const k of Object.keys(b)) {
      out[k] = lerpValue((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k], t);
    }
    return out as T;
  }
  return t < 0.5 ? a : b;
}

export const lerpTheme = (a: SceneTheme, b: SceneTheme, t: number): SceneTheme =>
  lerpValue(a, b, t);

/** smoothstep, so a theme change eases in and out. */
const ease = (t: number) => t * t * (3 - 2 * t);

export interface ThemeTween {
  current(): SceneTheme;
  /** Start blending towards `to`; `ms <= 0` switches at once. */
  to(theme: SceneTheme, ms: number): void;
  /** Advance by `dt` seconds; returns the blended theme while blending, else `null`. */
  update(dt: number): SceneTheme | null;
}

export function createThemeTween(initial: SceneTheme): ThemeTween {
  let from = initial;
  let target = initial;
  let now = initial;
  let duration = 0;
  let elapsed = 0;
  let pending = false;
  return {
    current: () => now,
    to(theme, ms) {
      from = now;
      target = theme;
      duration = Math.max(0, ms) / 1000;
      elapsed = 0;
      pending = true;
    },
    update(dt) {
      if (!pending) return null;
      elapsed += dt;
      const p = duration === 0 ? 1 : Math.min(1, elapsed / duration);
      now = p >= 1 ? target : lerpTheme(from, target, ease(p));
      if (p >= 1) pending = false;
      return now;
    },
  };
}
