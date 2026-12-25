/** Pixels of one panel. About one to one with the screen from where the visitor stands. */
export const W = 540;

export type Pen = CanvasRenderingContext2D;

export type Art = (x: Pen, t: number, colour: string) => void;

/** A steady pseudo-random number for a whole number, so nothing jumps between frames. */
const at = (i: number, k = 0): number => {
  const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
  return v - Math.floor(v);
};

/** Six boards hanging apart, one over the other, with signals running along their tracks. */
const boards: Art = (x, t, colour) => {
  const P = (u: number, v: number, l: number): [number, number] => [
    W / 2 + (u - v) * 168,
    176 + (u + v) * 62 - l * 34 + 60,
  ];
  for (let l = 0; l < 6; l++) {
    const lift = l + Math.sin(t * 0.8 + l * 0.5) * 0.1;
    const c = [P(0, 0, lift), P(1, 0, lift), P(1, 1, lift), P(0, 1, lift)];
    x.beginPath();
    c.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b)));
    x.closePath();
    x.fillStyle = l % 2 ? 'rgba(10,30,44,.82)' : 'rgba(8,38,34,.82)';
    x.fill();
    x.strokeStyle = colour;
    x.globalAlpha = 0.5 + l * 0.09;
    x.lineWidth = 1.5;
    x.stroke();
    x.globalAlpha = 1;
    for (let i = 0; i < 5; i++) {
      let u = at(i + l * 9) * 0.8 + 0.1;
      let v = at(i + l * 9, 1) * 0.8 + 0.1;
      const path: [number, number][] = [[u, v]];
      for (let j = 0; j < 3; j++) {
        const d = at(i * 7 + j + l * 31, 2) * 0.3 + 0.08;
        if (j % 2) u = Math.min(0.94, u + d);
        else v = v > 0.5 ? v - d : v + d;
        path.push([u, v]);
      }
      x.strokeStyle = 'rgba(226,180,106,.55)';
      x.lineWidth = 1.2;
      x.beginPath();
      path.forEach(([a, b], k) => {
        const q = P(a, b, lift);
        if (k) x.lineTo(...q);
        else x.moveTo(...q);
      });
      x.stroke();
      const s = ((t * 0.5 + at(i, l)) % 1) * 3;
      const k = Math.min(2, Math.floor(s));
      const f = s - k;
      const A = path[k]!;
      const B = path[k + 1]!;
      const q = P(A[0] + (B[0] - A[0]) * f, A[1] + (B[1] - A[1]) * f, lift);
      x.fillStyle = '#fff';
      x.fillRect(q[0] - 2, q[1] - 2, 4, 4);
    }
    if (l === 5) {
      const c2 = [
        P(0.38, 0.38, 5.15),
        P(0.62, 0.38, 5.15),
        P(0.62, 0.62, 5.15),
        P(0.38, 0.62, 5.15),
      ];
      x.fillStyle = '#0d1114';
      x.beginPath();
      c2.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b)));
      x.fill();
      x.strokeStyle = colour;
      x.stroke();
    }
  }
};

/** A scanner's fan sweeping over a track marked with cones. */
export const sweep: Art = (x, t, colour) => {
  const cx = W / 2;
  const cy = 316;
  const R = 280;
  const a = -Math.PI / 2 + Math.sin(t * 0.9) * 1.15;
  x.strokeStyle = colour;
  x.lineWidth = 1;
  for (let i = 1; i < 5; i++) {
    x.globalAlpha = 0.45;
    x.beginPath();
    x.arc(cx, cy, (R * i) / 4, -Math.PI * 0.92, -Math.PI * 0.08);
    x.stroke();
  }
  for (let i = 0; i < 26; i++) {
    x.globalAlpha = 0.6 * (1 - i / 26);
    x.lineWidth = 3;
    x.beginPath();
    x.moveTo(cx, cy);
    const b = a - Math.sign(Math.cos(t * 0.9)) * i * 0.018;
    x.lineTo(cx + Math.cos(b) * R, cy + Math.sin(b) * R);
    x.stroke();
  }
  for (let i = 0; i < 15; i++) {
    for (const s of [-1, 1]) {
      const d = 40 + ((i * 36 - t * 38 + 5400) % 540);
      const y = cy - d * 0.52;
      const X = cx + s * (92 - d * 0.1) + Math.sin(d * 0.012 + 1) * 58;
      if (d > 520) continue;
      const lit = Math.max(0, 1 - Math.abs(Math.atan2(y - cy, X - cx) - a) * 2.2);
      x.globalAlpha = 0.55 + lit * 0.45;
      x.fillStyle = s < 0 ? '#6db4ff' : '#ffd76a';
      for (let j = 0; j < 7; j++) {
        x.fillRect(X + (at(i * 9 + j, s) - 0.5) * 13, y + (at(i * 9 + j, 5) - 0.5) * 17, 2.4, 2.4);
      }
    }
  }
  x.globalAlpha = 1;
  x.fillStyle = colour;
  x.fillRect(cx - 9, cy - 5, 18, 14);
};

/** Two laps laid over each other, drawn as they are driven, with the place on the circuit beside them. */
const laps: Art = (x, t, colour) => {
  const f = (u: number, k: number) =>
    0.52 +
    0.24 * Math.sin(u * 9.4 + 0.6 + k * 0.05) +
    0.15 * Math.sin(u * 23 + 2 + k * 0.16) +
    0.05 * Math.sin(u * 57);
  const u1 = (t * 0.09) % 1;
  x.strokeStyle = 'rgba(255,255,255,.1)';
  x.lineWidth = 1;
  for (let i = 0; i <= 4; i++) {
    x.beginPath();
    x.moveTo(36, 40 + i * 38);
    x.lineTo(W - 36, 40 + i * 38);
    x.stroke();
  }
  for (const [k, c, w] of [
    [1.6, 'rgba(255,255,255,.42)', 2],
    [0, colour, 3],
  ] as const) {
    x.strokeStyle = c;
    x.lineWidth = w;
    x.beginPath();
    for (let i = 0; i <= 150; i++) {
      const u = i / 150;
      if (!k && u > u1) break;
      const X = 36 + u * (W - 72);
      const Y = 200 - f(u, k) * 160;
      if (i) x.lineTo(X, Y);
      else x.moveTo(X, Y);
    }
    x.stroke();
  }
  const lap = (u: number): [number, number] => {
    const a = u * Math.PI * 2;
    return [
      W / 2 + Math.cos(a) * (118 + 26 * Math.sin(a * 3)),
      272 + Math.sin(a) * (30 + 9 * Math.cos(a * 2)),
    ];
  };
  x.strokeStyle = 'rgba(255,255,255,.34)';
  x.lineWidth = 6;
  x.beginPath();
  for (let i = 0; i <= 90; i++) {
    const q = lap(i / 90);
    if (i) x.lineTo(...q);
    else x.moveTo(...q);
  }
  x.stroke();
  const q = lap(u1);
  x.fillStyle = colour;
  x.beginPath();
  x.arc(q[0], q[1], 9, 0, 7);
  x.fill();
};

/** Cards moving across the columns of a board as they are read and sorted. */
const pipeline: Art = (x, t, colour) => {
  const col = (W - 72) / 4;
  for (let i = 0; i < 4; i++) {
    x.fillStyle = 'rgba(255,255,255,.05)';
    x.fillRect(36 + i * col, 24, col - 12, 286);
    x.fillStyle = colour;
    x.globalAlpha = 0.75;
    x.fillRect(36 + i * col, 24, col - 12, 5);
    x.globalAlpha = 1;
  }
  for (let i = 0; i < 12; i++) {
    const cyc = (t * 0.07 + at(i)) % 1;
    const s = cyc * 4;
    const k = Math.min(3, Math.floor(s));
    const f = Math.max(0, (s - k - 0.72) / 0.28);
    const e = k === 3 ? 0 : f * f * (3 - 2 * f);
    const X = 36 + (k + e) * col + 7;
    const Y = 44 + ((i * 5) % 7) * 37;
    x.globalAlpha = k === 3 && s - k > 0.8 ? (1 - (s - k - 0.8) / 0.2) * 0.95 : 0.95;
    x.fillStyle = e > 0 ? colour : '#26303a';
    x.fillRect(X, Y, col - 26, 30);
    x.fillStyle = e > 0 ? '#12161a' : 'rgba(255,255,255,.62)';
    x.fillRect(X + 7, Y + 8, (col - 44) * (0.5 + at(i, 3) * 0.5), 4);
    x.fillRect(X + 7, Y + 17, (col - 44) * 0.42, 3);
  }
  x.globalAlpha = 1;
};

/** A web page putting itself together, block by block. */
export const layout: Art = (x, t, colour) => {
  const cyc = (t * 0.12) % 1;
  x.strokeStyle = 'rgba(255,255,255,.4)';
  x.lineWidth = 2;
  x.strokeRect(56, 22, W - 112, 290);
  x.beginPath();
  x.moveTo(56, 48);
  x.lineTo(W - 56, 48);
  x.stroke();
  for (let i = 0; i < 3; i++) {
    x.fillStyle = colour;
    x.beginPath();
    x.arc(74 + i * 16, 35, 4.5, 0, 7);
    x.fill();
  }
  const B: [number, number, number, number, number][] = [
    [72, 60, 396, 92, 1],
    [72, 164, 124, 66, 0],
    [208, 164, 124, 66, 0],
    [344, 164, 124, 66, 0],
    [72, 244, 250, 9, 2],
    [72, 260, 300, 9, 2],
    [72, 276, 210, 9, 2],
    [392, 244, 76, 26, 1],
  ];
  B.forEach(([a, b, w, h, kind], i) => {
    const f = Math.min(1, Math.max(0, cyc * 11 - i));
    const e = 1 - (1 - f) ** 3;
    x.globalAlpha = e * (cyc > 0.94 ? (1 - cyc) / 0.06 : 1);
    x.fillStyle = kind === 1 ? colour : kind ? 'rgba(255,255,255,.6)' : 'rgba(255,255,255,.18)';
    x.fillRect(a, b + (1 - e) * 26, w, h);
  });
  x.globalAlpha = 1;
};

export const ART: Record<string, Art> = {
  'six-layer-ecu': boards,
  'driverless-perception': sweep,
  'lap-analysis-toolchain': laps,
  'verse-job-tracker': pipeline,
  'orion-website': layout,
};
