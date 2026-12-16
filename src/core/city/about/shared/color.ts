// Canvases and shaders can't read var() or color-mix(): let the browser resolve a custom property down to a pixel.

export type RGB = [number, number, number];

/** The value of CSS custom properties on `el`, as 0 … 255 channels. */
export function readColors<K extends string>(
  el: HTMLElement,
  names: Record<K, string>,
): Record<K, RGB> {
  const probe = el.appendChild(document.createElement('i'));
  const ctx = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext(
    '2d',
    { willReadFrequently: true },
  )!;
  const out = {} as Record<K, RGB>;
  for (const key in names) {
    probe.style.color = `var(${names[key]})`;
    ctx.fillStyle = getComputedStyle(probe).color;
    ctx.fillRect(0, 0, 1, 1);
    const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
    out[key] = [r, g, b];
  }
  probe.remove();
  return out;
}

export const mix = (a: RGB, b: RGB, t: number): RGB => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];
export const css = ([r, g, b]: RGB, alpha = 1) => `rgb(${r | 0} ${g | 0} ${b | 0} / ${alpha})`;

/** A steady pseudo-random number, 0 … 1, for a grain. */
export function hash(a: number, b: number, c = 0): number {
  let x =
    Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul((c | 0) + 7, 1013904223);
  x = Math.imul(x ^ (x >>> 13), 1274126177);
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
}
