/**
 * 2D-canvas helpers for generated textures (signs, billboards, monitor UIs). Fonts are the
 * site's own self-hosted families, with generic fallbacks (the canvas may draw before they
 * load; textures redraw on `document.fonts.ready`).
 */
import { CanvasTexture, LinearFilter, SRGBColorSpace } from 'three';

export const FONT_DISPLAY = "'Chakra Petch', ui-sans-serif, system-ui, sans-serif";
export const FONT_MONO = "'JetBrains Mono', ui-monospace, Menlo, Consolas, monospace";
export const FONT_CJK =
  "'Noto Sans JP', 'Hiragino Sans', 'Yu Gothic', 'Microsoft YaHei', sans-serif";

export interface CanvasSurface {
  canvas: HTMLCanvasElement;
  /** null in environments without a 2D canvas (jsdom); callers then skip drawing. */
  g: CanvasRenderingContext2D | null;
  texture: CanvasTexture;
}

/** A power-of-two canvas wrapped in an sRGB CanvasTexture (no mipmaps: it may redraw). */
export function createSurface(width: number, height: number): CanvasSurface {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  let g: CanvasRenderingContext2D | null;
  try {
    g = canvas.getContext('2d');
  } catch {
    g = null;
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.generateMipmaps = false;
  texture.minFilter = LinearFilter;
  return { canvas, g, texture };
}

/** Run `draw` now and once more when web fonts finish loading. */
export function drawWithFonts(surface: CanvasSurface, draw: (g: CanvasRenderingContext2D) => void) {
  const run = () => {
    if (!surface.g) return;
    draw(surface.g);
    surface.texture.needsUpdate = true;
  };
  run();
  const fonts = (document as Document & { fonts?: FontFaceSet }).fonts;
  void fonts?.ready.then(run).catch(() => {});
}

/** Largest font size (px) at which `text` fits `maxWidth`, capped at `maxSize`. */
export function fitFont(
  g: CanvasRenderingContext2D,
  text: string,
  family: string,
  weight: number,
  maxWidth: number,
  maxSize: number,
): number {
  g.font = `${weight} ${maxSize}px ${family}`;
  const w = g.measureText(text).width;
  return w > maxWidth ? Math.floor((maxSize * maxWidth) / w) : maxSize;
}
