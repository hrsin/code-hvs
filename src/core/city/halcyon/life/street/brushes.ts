/** Eight posters for things that do not exist, drawn once into one picture: four across, two down, 512 by 768 each. */
export type Q = CanvasRenderingContext2D;

export const W = 512;

export const H = 768;

export const TAU = Math.PI * 2;

export const sky = (q: Q, a: string, b: string, c = b): void => {
  const g = q.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, a);
  g.addColorStop(0.6, b);
  g.addColorStop(1, c);
  q.fillStyle = g;
  q.fillRect(0, 0, W, H);
};

export const disc = (q: Q, x: number, y: number, r: number, c: string): void => {
  q.fillStyle = c;
  q.beginPath();
  q.arc(x, y, r, 0, TAU);
  q.fill();
};

export const shape = (q: Q, c: string, ...p: [number, number][]): void => {
  q.fillStyle = c;
  q.beginPath();
  p.forEach(([x, y], i) => (i ? q.lineTo(x, y) : q.moveTo(x, y)));
  q.closePath();
  q.fill();
};

/** Wedges of light spreading from a point. */
export const rays = (
  q: Q,
  x: number,
  y: number,
  c: string,
  n: number,
  r = 1200,
  a0 = 0,
  a1 = TAU,
): void => {
  for (let i = 0; i < n; i += 2) {
    const a = a0 + ((a1 - a0) * i) / n;
    const b = a0 + ((a1 - a0) * (i + 1)) / n;
    shape(
      q,
      c,
      [x, y],
      [x + Math.cos(a) * r, y + Math.sin(a) * r],
      [x + Math.cos(b) * r, y + Math.sin(b) * r],
    );
  }
};

/** A line of period lettering, squeezed or stretched to an exact width. */
export const words = (
  q: Q,
  text: string,
  y: number,
  size: number,
  c: string,
  width: number,
  face = 'Federo',
): void => {
  q.save();
  q.fillStyle = c;
  q.textAlign = 'center';
  q.textBaseline = 'alphabetic';
  q.font = `${face === 'Federo' ? '' : '600 '}${size}px "${face}", sans-serif`;
  q.translate(W / 2, y);
  q.scale(width / q.measureText(text).width, 1);
  q.fillText(text, 0, 0);
  q.restore();
};

export const small = (q: Q, text: string, y: number, c: string, width = 400): void =>
  words(q, text, y, 25, c, width, 'IBM Plex Sans');

export const frame = (q: Q, c: string): void => {
  q.strokeStyle = c;
  q.lineWidth = 7;
  q.strokeRect(20, 20, W - 40, H - 40);
  q.lineWidth = 2;
  q.strokeRect(31, 31, W - 62, H - 62);
};
