// The small drawings beside the project gallery: what each project does, not what it looks like. Each is a pure
// function of `k`, 0 (the problem) … 1 (the result), so the still version is simply its last picture.
import type { Visual } from '../contentTypes';

/** Every scene is drawn 150 units high; the width follows the screen it is on. */
export const SCENE_H = 150;

export interface Pen {
  c: CanvasRenderingContext2D;
  /** units */
  w: number;
  /** the project's colour, and the one for what is plain or not yet done */
  accent: string;
  ink: string;
}
type Scene = (p: Pen, k: number) => void;

export const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
/** how far along k is between a and b, eased in and out */
export const part = (k: number, a: number, b: number) => {
  const x = clamp01((k - a) / (b - a));
  return x * x * (3 - 2 * x);
};
const mix = (a: number, b: number, x: number) => a + (b - a) * x;

function line(p: Pen, points: readonly (readonly [number, number])[], close = false) {
  p.c.beginPath();
  points.forEach(([x, y], i) => (i ? p.c.lineTo(x, y) : p.c.moveTo(x, y)));
  if (close) p.c.closePath();
}
function use(p: Pen, colour: string, alpha: number, width = 1.5) {
  p.c.globalAlpha = clamp01(alpha);
  p.c.strokeStyle = colour;
  p.c.fillStyle = colour;
  p.c.lineWidth = width;
}

/** Five boards, wired to one another, come together as one with six layers. */
const board: Scene = (p, k) => {
  const { c, w } = p;
  const cx = w / 2;
  const come = part(k, 0.15, 0.6);
  const one = part(k, 0.46, 0.92);
  const from = [
    [-0.36, 38],
    [-0.3, 108],
    [0, 30],
    [0.32, 42],
    [0.34, 112],
  ] as const;
  const at = from.map(([x, y]) => [mix(cx + x * w, cx, come), mix(y, 75, come)] as const);
  use(p, p.ink, 0.45 * (1 - come), 1);
  c.setLineDash([3, 4]);
  line(p, [at[0]!, at[1]!, at[2]!, at[4]!, at[3]!, at[2]!]);
  c.stroke();
  c.setLineDash([]);
  for (const [x, y] of at) {
    use(p, p.ink, 0.8 * (1 - one));
    c.strokeRect(x - 20, y - 13, 40, 26);
    c.strokeRect(x - 6, y - 5, 12, 10);
    for (const s of [-1, 1]) {
      line(p, [
        [x + s * 6, y],
        [x + s * 15, y],
      ]);
      c.stroke();
    }
  }
  // the layers fan out from the bottom one
  for (let i = 5; i >= 0; i--) {
    const y = 75 + (i - 2.5) * 13 * one;
    const top = i === 0;
    const rim = [
      [cx, y - 26],
      [cx + 62, y],
      [cx, y + 26],
      [cx - 62, y],
    ] as const;
    line(p, rim, true);
    use(p, p.accent, one * (top ? 0.22 : 0.07));
    c.fill();
    use(p, p.accent, one * (top ? 1 : 0.55));
    c.stroke();
    if (!top) continue;
    line(
      p,
      rim.map(([x, yy]) => [mix(cx, x, 0.32), mix(y, yy, 0.32)] as const),
      true,
    );
    c.fill();
    for (const [dx, dy] of [
      [1, 0.42],
      [-1, 0.42],
      [1, -0.42],
      [-1, -0.42],
    ] as const) {
      line(p, [
        [cx + dx * 13, y + dy * 13],
        [cx + dx * 34, y + dy * 34],
      ]);
      c.stroke();
    }
  }
};

/** A LiDAR's sweep finds the edges of what stands ahead; the two cameras' views then close them into shapes. */
const lidar: Scene = (p, k) => {
  const { c, w } = p;
  const ox = w / 2;
  const oy = 140;
  const things = [
    [-0.33, 62, 34, 26],
    [-0.12, 30, 26, 20],
    [0.12, 46, 30, 24],
    [0.33, 74, 36, 28],
  ] as const;
  const sweep = part(k, 0.05, 0.55);
  const fuse = part(k, 0.6, 0.95);
  const ray = mix(Math.PI * 1.02, Math.PI * 1.98, sweep);
  use(p, p.ink, 0.22, 1);
  for (const r of [45, 80, 115]) {
    c.beginPath();
    c.arc(ox, oy, r, Math.PI, 0);
    c.stroke();
  }
  // the cameras, one at each side of the sensor
  for (const s of [-1, 1]) {
    line(
      p,
      [
        [ox + s * 14, oy],
        [ox + s * 14 - w * 0.4, 8],
        [ox + s * 14 + w * 0.4, 8],
      ],
      true,
    );
    use(p, p.accent, 0.08 * fuse);
    c.fill();
  }
  if (sweep < 1) {
    use(p, p.accent, 0.9 * (sweep > 0 ? 1 : 0));
    line(p, [
      [ox, oy],
      [ox + Math.cos(ray) * w * 0.6, oy + Math.sin(ray) * w * 0.6],
    ]);
    c.stroke();
  }
  for (const [fx, y, tw, th] of things) {
    const x = ox + fx * w;
    for (let i = 0; i <= 8; i++) {
      // the sensor sees the near side only
      const px = x - tw / 2 + (tw * i) / 8;
      const py = y + th / 2 + Math.sin(i * 2.1 + x) * 1.4 * (1 - fuse);
      const seen = Math.atan2(py - oy, px - ox) + Math.PI * 2 <= ray;
      if (!seen) continue;
      use(p, p.accent, 0.95);
      c.fillRect(px - 1.2, py - 1.2, 2.4, 2.4);
    }
    use(p, p.accent, fuse);
    c.strokeRect(x - tw / 2, y - th / 2, tw, th);
    use(p, p.accent, fuse * 0.16);
    c.fillRect(x - tw / 2, y - th / 2, tw, th);
  }
  use(p, p.ink, 0.9);
  c.fillRect(ox - 20, oy - 5, 40, 7);
};

/** The clean trace: two laps' worth of bends. */
const trace = (x: number) =>
  Math.sin(x * 9.5) * 0.5 + Math.sin(x * 19 + 1) * 0.28 + Math.sin(x * 4.2) * 0.2;
/** the same picture every time: noise by place, not by chance */
const noise = (i: number) => (((Math.sin(i * 127.1) * 43758.5453) % 1) + 1) % 1;

/** A noisy recording; a scan line goes over it and leaves the clean signal behind. */
const signal: Scene = (p, k) => {
  const { c, w } = p;
  const scan = part(k, 0.12, 0.9);
  const x0 = 14;
  const span = w - 28;
  use(p, p.ink, 0.16, 1);
  for (const y of [35, 75, 115]) {
    line(p, [
      [x0, y],
      [x0 + span, y],
    ]);
    c.stroke();
  }
  const n = 150;
  const clean: [number, number][] = [];
  const raw: [number, number][] = [];
  for (let i = 0; i <= n; i++) {
    const at = i / n;
    const y = 75 - trace(at) * 48;
    if (at <= scan) clean.push([x0 + at * span, y]);
    if (at >= scan) raw.push([x0 + at * span, y + (noise(i) - 0.5) * 52]);
  }
  use(p, p.ink, 0.7, 1);
  line(p, raw);
  c.stroke();
  use(p, p.accent, 1, 2.4);
  line(p, clean);
  c.stroke();
  if (scan > 0 && scan < 1) {
    use(p, p.accent, 0.8);
    line(p, [
      [x0 + scan * span, 14],
      [x0 + scan * span, 136],
    ]);
    c.stroke();
  }
};

/** A posting is read line by line, and what it says goes on a card that moves through the tracker's stages. */
const pipeline: Scene = (p, k) => {
  const { c, w } = p;
  const page = { x: w * 0.06, y: 18, w: w * 0.26, h: 114 };
  use(p, p.ink, 0.7);
  c.strokeRect(page.x, page.y, page.w, page.h);
  const read = part(k, 0.05, 0.45);
  const lines = 7;
  const key = [1, 3, 5]; // the lines that matter
  const colX = (i: number) => w * (0.42 + i * 0.19);
  const cw = w * 0.16;
  for (let i = 0; i < 3; i++) {
    use(p, p.ink, 0.35, 1);
    c.strokeRect(colX(i), page.y, cw, page.h);
    use(p, p.ink, 0.5);
    c.fillRect(colX(i) + 5, page.y + 6, cw * 0.4, 2.5);
  }
  // the card: made from the lines, then on from stage to stage
  const stage = part(k, 0.62, 0.78) + part(k, 0.82, 0.96);
  const cardX = mix(colX(0), colX(2), stage / 2) + 5;
  const cardY = page.y + 18;
  const made = part(k, 0.42, 0.6);
  use(p, p.accent, made);
  c.strokeRect(cardX, cardY, cw - 10, 40);
  use(p, p.accent, made * 0.14);
  c.fillRect(cardX, cardY, cw - 10, 40);
  for (let i = 0; i < lines; i++) {
    const y = page.y + 13 + i * 14.5;
    const len = (page.w - 16) * (0.6 + 0.4 * noise(i + 4));
    const n = key.indexOf(i);
    const lit = n >= 0 && read * lines > i + 0.5;
    use(p, lit ? p.accent : p.ink, lit ? 1 : 0.45);
    c.fillRect(page.x + 8, y, len, 3);
    if (n < 0) continue;
    const fly = part(k, 0.3 + n * 0.06, 0.52 + n * 0.06);
    if (!fly) continue;
    use(p, p.accent, 1);
    c.fillRect(
      mix(page.x + 8, cardX + 5, fly),
      mix(y, cardY + 9 + n * 10, fly),
      mix(len, (cw - 20) * (1 - n * 0.18), fly),
      3,
    );
  }
  if (read > 0 && read < 1) {
    use(p, p.accent, 0.25);
    c.fillRect(page.x, page.y + read * (page.h - 10), page.w, 10);
  }
};

/** One page goes from a wide screen to a tablet to a phone, and its blocks find their places. */
const site: Scene = (p, k) => {
  const { c, w } = p;
  const toTablet = part(k, 0.2, 0.42);
  const toPhone = part(k, 0.6, 0.85);
  const fw = mix(mix(Math.min(w * 0.82, 240), 128, toTablet), 68, toPhone);
  const fh = mix(108, 128, toPhone);
  const x = (w - fw) / 2;
  const y = (SCENE_H - fh) / 2;
  use(p, p.ink, 0.8);
  c.strokeRect(x, y, fw, fh);
  line(p, [
    [x, y + 11],
    [x + fw, y + 11],
  ]);
  c.stroke();
  for (let i = 0; i < 3; i++) c.fillRect(x + 5 + i * 6, y + 4.5, 3, 3);
  const inner = fw - 14;
  const top = y + 18;
  use(p, p.accent, 0.9);
  c.fillRect(x + 7, top, inner, 24);
  // three blocks: in a row, two and one, one under another
  const third = (inner - 12) / 3;
  const half = (inner - 6) / 2;
  const row2 = top + 30;
  const spots = [
    [
      [0, 0, third, 46],
      [0, 0, half, 22],
      [0, 0, inner, 20],
    ],
    [
      [third + 6, 0, third, 46],
      [half + 6, 0, half, 22],
      [0, 25, inner, 20],
    ],
    [
      [2 * (third + 6), 0, third, 46],
      [0, 27, inner, 22],
      [0, 50, inner, 20],
    ],
  ] as const;
  for (const s of spots) {
    const [bx, by, bw, bh] = [0, 1, 2, 3].map((j) =>
      mix(mix(s[0][j]!, s[1][j]!, toTablet), s[2][j]!, toPhone),
    ) as [number, number, number, number];
    use(p, p.accent, 0.2);
    c.fillRect(x + 7 + bx, row2 + by, bw, bh);
    use(p, p.accent, 0.8, 1);
    c.strokeRect(x + 7 + bx, row2 + by, bw, bh);
  }
};

export const SCENES: Record<Visual['type'], Scene> = {
  board,
  lidar,
  lap: signal,
  signal,
  pipeline,
  site,
};
