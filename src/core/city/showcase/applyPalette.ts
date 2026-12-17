import { FACE } from './lib/faces';
import type { ScenePalette } from './palette';

/** The colours the cards' faces are drawn in from here on. */
export function facePalette(p: ScenePalette): void {
  FACE.glassTop = p.glassTop;
  FACE.glassBot = p.glassBot;
  FACE.ink = p.ink;
  FACE.cool = p.cool;
  FACE.alpha = p.labelAlpha;
  FACE.accents = p.accents;
  FACE.glows = p.glows;
}

/** …and the HUD's CSS variables. */
export function hudPalette(p: ScenePalette, root: HTMLElement): void {
  root.style.setProperty('--page', p.page);
  root.style.setProperty('--text', p.hud.text);
  root.style.setProperty('--muted', p.hud.muted);
  root.style.setProperty('--line', p.hud.line);
  root.style.setProperty('--button', p.hud.button);
}

export function applyPalette(p: ScenePalette, root: HTMLElement): void {
  facePalette(p);
  hudPalette(p, root);
}
