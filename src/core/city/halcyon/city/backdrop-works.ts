import { bearing, Site } from './backdrop-site';
import { FACE, type Look, type P2, type Sheet } from './backdrop-sheet';
import { RIVER } from './corridors';

/** Three arches one inside the other with rays between them: half a sunrise, six kilometres wide. */
export function sunriseArch(s: Sheet): void {
  const q = new Site(s, bearing(-31, 20500), { face: FACE.built, depth: 0.62 });
  const at = (r: number, k: number): P2 => [
    -Math.cos(k * Math.PI) * r,
    Math.sin(k * Math.PI) * r * 1.12,
  ];
  for (const k of [0.17, 0.335, 0.5, 0.665, 0.83]) {
    const [x, y] = at(1, k);
    const [a, b] = [1500, 3050];
    const w = 48;
    q.face(
      [
        [x * a - y * w, y * a + x * w, -60],
        [x * a + y * w, y * a - x * w, -60],
        [x * b + y * w, y * b - x * w, -60],
        [x * b - y * w, y * b + x * w, -60],
      ],
      [0, 0.2, 1],
    );
  }
  for (const [r, w, f] of [
    [3000, 330, 0],
    [2240, 230, 90],
    [1540, 160, 180],
  ] as const) {
    const n = 26;
    for (let i = 0; i < n; i++) {
      const k0 = i / n;
      const k1 = (i + 1) / n;
      const [x, y] = at(1, (k0 + k1) / 2);
      const band = (r0: number, r1: number, f0: number, f1: number, lean: number): void => {
        const [a, b, c, d] = [at(r0, k0), at(r1, k0), at(r1, k1), at(r0, k1)];
        q.face(
          [
            [...a, f0],
            [...b, f1],
            [...c, f1],
            [...d, f0],
          ],
          [x * lean, y * lean, 1],
        );
      };
      band(r, r, -380, 0, -6); // the underside, in the shade
      band(r, r + w * 0.45, f, f + 60, -0.9);
      band(r + w * 0.45, r + w, f + 60, f, 0.9);
    }
  }
  q.box(-210, 210, 3560, 3980, 80);
  q.box(-120, 120, 3980, 4330, 60);
  q.box(-45, 45, 4330, 4800, 40);
  q.lamp(0, 4830);
  q.lamp(-3160, 760, 90, 150);
  q.lamp(3160, 760, 90, 150);
}

/** A mast to the stars: it climbs out of the weather, and nobody in the city has seen its top. */
export function skyMast(s: Sheet): void {
  const q = new Site(s, bearing(35, 14800), {
    face: FACE.built,
    depth: 0.8,
    cover: (y) => 1 - Math.min(1, Math.max(0, (y - 4200) / 5200)) ** 0.8,
  });
  const collar = (y: number, r: number, h: number): void =>
    q.turned(
      [
        [r * 0.45, y - h],
        [r, y],
        [r, y + h * 0.4],
        [r * 0.5, y + h * 0.9],
      ],
      8,
      true,
    );
  const r = (y: number): number => 95 + 560 * Math.exp(-y / 620) + 120 * Math.exp(-y / 3600);
  const line = (a: number, b: number, n: number): P2[] =>
    Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n).map((y) => [r(y), y]);
  q.turned(line(6400, 9400, 3), 6, true);
  collar(6400, 300, 120);
  q.turned(line(4300, 6400, 3), 6, true);
  collar(4300, 360, 150);
  q.turned(line(2500, 4300, 3), 6, true);
  collar(2500, 450, 190);
  q.turned(line(0, 2500, 12), 8, true);
  // its foot is stepped like the crowns of the city
  for (const [w, h, f] of [
    [500, 1240, 560],
    [800, 800, 660],
    [1180, 430, 760],
  ] as const) {
    q.box(-w, w, 0, h, f, 400);
  }
  q.lamp(0, 2640, 460);
  q.lamp(0, 4420, 370);
  q.lamp(0, 6500, 310, 170);
}

/** A mountain that people built: a stepped city for a million, two and a half kilometres high. */
export function terracedMount(s: Sheet): void {
  const q = new Site(s, bearing(75, 13600), { face: FACE.built, depth: 0.78 });
  const steps: P2[] = [];
  const tiers = [
    [1720, 360],
    [1460, 700],
    [1210, 1020],
    [970, 1330],
    [740, 1620],
    [520, 1880],
    [320, 2100],
  ] as const;
  let y = 0;
  for (const [r, top] of tiers) {
    steps.push([r, y], [r * 0.965, top]);
    y = top;
  }
  steps.push([150, 2110], [120, 2420], [60, 2440], [34, 2900]);
  q.turned(steps, 7);
  // wings of the crown, like the sunbursts on the avenue
  for (const [a, h] of [
    [250, 2330],
    [200, 2460],
  ] as const) {
    q.box(-a, -a + 60, 2090, h, 120, 60);
    q.box(a - 60, a, 2090, h, 120, 60);
  }
  q.lamp(0, 2920, 60);
  for (const a of [-1500, 1500]) q.lamp(a, 740, 400, 140);
}

/** The great dam in the western pass, where the city's canal comes from (RIVER): a curved wall with a fall in its middle. */
export function greatDam(s: Sheet): void {
  const look: Look = { face: FACE.built, depth: 0.74 };
  const q = new Site(s, [-13400, RIVER.z], look);
  const HALF = 2500;
  const H = 1420;
  const bow = (a: number): number => 620 * (a / HALF) ** 2;
  const n = 14;
  for (let i = 0; i < n; i++) {
    const a0 = -HALF + (2 * HALF * i) / n;
    const a1 = a0 + (2 * HALF) / n;
    const lean = (-620 * (a0 + a1)) / HALF ** 2;
    const [f0, f1] = [bow(a0), bow(a1)];
    q.face(
      [
        [a0, H, f0 - 260],
        [a1, H, f1 - 260],
        [a1, H, f1],
        [a0, H, f0],
      ],
      [0, 1, 0.1],
    );
    q.face(
      [
        [a0, 0, f0 + 420],
        [a1, 0, f1 + 420],
        [a1, H, f1],
        [a0, H, f0],
      ],
      [lean, 0.3, 1],
    );
  }
  for (const a of [2150, 1700, 1250, 800]) {
    for (const k of [-a, a]) {
      const f = bow(k) + 260;
      q.box(k - 105, k + 105, 0, H * 0.72, f + 160, 320);
      q.box(k - 68, k + 68, H * 0.72, H + 130, f, 240);
    }
  }
  const WATER = { face: FACE.water, depth: look.depth };
  q.face(
    [
      [-235, 0, 560],
      [235, 0, 560],
      [190, 1240, 130],
      [-190, 1240, 130],
    ],
    [0, 0.3, 1],
    [0, 0.3, 1],
    WATER,
  );
  for (const k of [-1, 1]) {
    const c = k * 400;
    q.box(c - 165, c + 165, 0, 1680, 600, 620);
    q.box(c - 118, c + 118, 1680, 2010, 540, 480);
    q.box(c - 70, c + 70, 2010, 2290, 480, 340);
    q.box(c - 22, c + 22, 2290, 2560, 440, 200);
    q.lamp(c, 2590, 460);
  }
  q.lamp(-HALF, H + 80, 620, 120);
  q.lamp(HALF, H + 80, 620, 120);
}

/** A viaduct from peak to peak across the southern valley. */
export function highViaduct(s: Sheet): void {
  const q = new Site(s, bearing(173, 15200), { face: FACE.built, depth: 0.72 });
  const SPAN = 860;
  const DECK = 1500;
  const r = SPAN / 2 - 70;
  const spring = DECK - 130 - r;
  for (let i = -4; i < 4; i++) {
    const c = (i + 0.5) * SPAN;
    const n = 10;
    for (let k = 0; k < n; k++) {
      const p = (j: number): P2 => [
        c - Math.cos((j / n) * Math.PI) * r,
        spring + Math.sin((j / n) * Math.PI) * r,
      ];
      const [a, b] = [p(k), p(k + 1)];
      q.face(
        [
          [...a, 0],
          [...b, 0],
          [b[0], DECK, 0],
          [a[0], DECK, 0],
        ],
        [0, 0.1, 1],
      );
    }
  }
  for (let i = -4; i <= 4; i++) {
    const a = i * SPAN;
    q.box(a - 72, a + 72, 0, DECK, 20, 200);
    q.box(a - 105, a + 105, 0, spring * 0.62, 60, 260);
  }
  q.box(-4 * SPAN - 300, 4 * SPAN + 300, DECK, DECK + 80, 40, 240);
  for (const a of [-2 * SPAN, 2 * SPAN]) {
    q.box(a - 110, a + 110, DECK + 80, DECK + 420, 60);
    q.box(a - 70, a + 70, DECK + 420, DECK + 680, 50);
    q.box(a - 26, a + 26, DECK + 680, DECK + 900, 40, 60);
    q.lamp(a, DECK + 930, 40);
  }
}
