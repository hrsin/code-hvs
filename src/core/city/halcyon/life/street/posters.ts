import { disc, frame, H, type Q, rays, shape, sky, small, TAU, W, words } from './brushes';

export const POSTERS: ((q: Q) => void)[] = [
  (q) => {
    // ORBIT AIR: a ringed planet and a liner climbing away from it
    sky(q, '#0b1b33', '#17456a', '#e0733a');
    for (let i = 0; i < 70; i++) {
      disc(q, (i * 197) % W, (i * 131) % 420, 1 + (i % 3) * 0.7, '#f4e3bd');
    }
    disc(q, 300, 330, 150, '#eab05a');
    disc(q, 336, 304, 128, '#f6d79a');
    q.strokeStyle = '#c23a22';
    q.lineWidth = 16;
    q.beginPath();
    q.ellipse(300, 330, 236, 46, -0.42, 0.12, Math.PI - 0.12);
    q.stroke();
    q.strokeStyle = '#f6e7c4';
    q.lineWidth = 4;
    q.beginPath();
    q.ellipse(300, 330, 256, 54, -0.42, 0.1, Math.PI - 0.1);
    q.stroke();
    q.save();
    q.translate(150, 470);
    q.rotate(-0.95);
    shape(q, '#f6e7c4', [-150, -14], [40, -30], [150, 0], [40, 30], [-150, 14]);
    shape(q, '#c23a22', [-150, -14], [-190, -66], [-110, -20]);
    shape(q, '#c23a22', [-150, 14], [-190, 66], [-110, 20]);
    shape(q, '#0b1b33', [70, -14], [104, -8], [104, 8], [70, 14]);
    shape(q, '#ffd98a', [-150, -9], [-300, 0], [-150, 9]);
    q.restore();
    words(q, 'ORBIT AIR', 672, 108, '#f8ecd0', 430);
    small(q, 'SEVEN MOONS  ·  ONE TICKET', 718, '#ffdf9e');
    frame(q, '#f0c878');
  },
  (q) => {
    // KAIROS: a clock face as a rising sun
    sky(q, '#0c0b0a', '#1a130a');
    rays(q, 256, 420, '#b9822c', 48, 700, Math.PI, TAU);
    disc(q, 256, 420, 214, '#0c0b0a');
    for (const [r, c] of [
      [196, '#e5b556'],
      [180, '#0c0b0a'],
      [168, '#e9d3a0'],
      [120, '#0f2a2c'],
      [70, '#e5b556'],
    ] as const) {
      disc(q, 256, 420, r, c);
    }
    for (let i = 0; i < 12; i++) {
      q.save();
      q.translate(256, 420);
      q.rotate((i / 12) * TAU);
      shape(q, '#0c0b0a', [-6, -162], [6, -162], [3, -126], [-3, -126]);
      q.restore();
    }
    for (const [a, l, w] of [
      [-0.9, 104, 11],
      [0.35, 148, 7],
    ] as const) {
      q.save();
      q.translate(256, 420);
      q.rotate(a);
      shape(q, '#b7301d', [-w, 20], [w, 20], [2, -l], [-2, -l]);
      q.restore();
    }
    disc(q, 256, 420, 14, '#e9d3a0');
    shape(q, '#0c0b0a', [0, 560], [W, 560], [W, H], [0, H]);
    words(q, 'KAIROS', 676, 122, '#eebf62', 420);
    small(q, 'THE RIGHT MOMENT, EVERY MOMENT', 720, '#e9d3a0');
    words(q, 'FINE CHRONOMETERS', 92, 34, '#eebf62', 360);
    frame(q, '#b9822c');
  },
  (q) => {
    // NIGHT MARKET: strings of paper lanterns
    sky(q, '#072028', '#0f4148', '#d9842f');
    for (let k = 0; k < 4; k++) {
      const y0 = 90 + k * 92;
      q.strokeStyle = '#061418';
      q.lineWidth = 3;
      q.beginPath();
      q.moveTo(-10, y0);
      q.quadraticCurveTo(256, y0 + 80, 522, y0 - 20);
      q.stroke();
      for (let i = 0; i < 5; i++) {
        const t = (i + 0.5 + (k % 2) * 0.25) / 5.4;
        const x = t * W;
        const y = y0 + 160 * t * (1 - t) - 20 * t * t + 30;
        const r = 22 + k * 7;
        const c = ['#f2a33a', '#d6452b', '#f3d9a0'][(i + k) % 3]!;
        disc(q, x, y, r * 1.7, 'rgba(255,190,90,.14)');
        q.fillStyle = c;
        q.beginPath();
        q.ellipse(x, y, r, r * 1.2, 0, 0, TAU);
        q.fill();
        shape(
          q,
          '#061418',
          [x - r * 0.4, y - r * 1.3],
          [x + r * 0.4, y - r * 1.3],
          [x + r * 0.4, y - r * 1.05],
          [x - r * 0.4, y - r * 1.05],
        );
      }
    }
    for (let i = 0; i < 9; i++) {
      shape(
        q,
        '#061418',
        [i * 60 - 10, 640],
        [i * 60 + 18, 556 + (i % 3) * 16],
        [i * 60 + 46, 640],
      );
    }
    shape(q, '#061418', [0, 610], [W, 610], [W, H], [0, H]);
    words(q, 'NIGHT', 540, 118, '#ffe0a0', 400);
    words(q, 'MARKET', 694, 92, '#f2a33a', 420);
    small(q, 'UNDER THE BRIDGE  ·  TILL DAWN', 734, '#f3d9a0');
    frame(q, '#f2a33a');
  },
  (q) => {
    // RIOT RADIO: a mast shouting
    sky(q, '#c22a1c', '#d9402a', '#7c130f');
    for (let r = 340; r > 40; r -= 50) {
      q.strokeStyle = r % 100 === 40 ? '#f7e3bb' : '#1a0c0a';
      q.lineWidth = 17;
      q.beginPath();
      q.arc(256, 210, r, Math.PI * 0.08, Math.PI * 0.92, true);
      q.stroke();
    }
    shape(q, '#1a0c0a', [256, 196], [330, 600], [182, 600]);
    shape(q, '#d9402a', [256, 286], [300, 600], [212, 600]);
    for (let y = 330; y < 600; y += 62) {
      const w = ((y - 196) / 404) * 74;
      shape(q, '#1a0c0a', [256 - w, y], [256 + w, y], [256 + w, y + 10], [256 - w, y + 10]);
    }
    disc(q, 256, 200, 30, '#f7e3bb');
    disc(q, 256, 200, 17, '#c22a1c');
    shape(q, '#1a0c0a', [0, 590], [W, 560], [W, H], [0, H]);
    words(q, 'RIOT RADIO', 684, 104, '#f7e3bb', 436);
    small(q, 'LOUD ON EVERY BAND', 728, '#f0a03a', 360);
    frame(q, '#f7e3bb');
  },
  (q) => {
    // MOONMILK: a bottle with the moon in it
    sky(q, '#bfd9b4', '#8fc0a4', '#5d9a86');
    rays(q, 256, 360, 'rgba(255,255,240,.35)', 36);
    disc(q, 256, 360, 205, '#f7f3dc');
    q.fillStyle = '#ffffff';
    q.beginPath();
    q.moveTo(214, 150);
    q.lineTo(298, 150);
    q.lineTo(298, 226);
    q.bezierCurveTo(298, 270, 356, 280, 356, 350);
    q.lineTo(356, 556);
    q.quadraticCurveTo(356, 580, 332, 580);
    q.lineTo(180, 580);
    q.quadraticCurveTo(156, 580, 156, 556);
    q.lineTo(156, 350);
    q.bezierCurveTo(156, 280, 214, 270, 214, 226);
    q.closePath();
    q.fill();
    q.strokeStyle = '#1f4a42';
    q.lineWidth = 7;
    q.stroke();
    shape(q, '#c43a24', [204, 118], [308, 118], [308, 156], [204, 156]);
    disc(q, 256, 430, 74, '#1f4a42');
    disc(q, 256, 430, 62, '#f4e6b0');
    disc(q, 282, 416, 52, '#1f4a42');
    words(q, 'MOONMILK', 684, 100, '#143c35', 430);
    small(q, 'DRINK IT COLD', 726, '#143c35', 260);
    frame(q, '#1f4a42');
  },
  (q) => {
    // GRAND AERO: three racers over a horizon
    sky(q, '#f0c36a', '#e88a3c', '#b23a22');
    rays(q, 256, 520, 'rgba(255,240,190,.32)', 40, 900, Math.PI, TAU);
    disc(q, 256, 520, 120, '#f8e8bd');
    for (const [x, y, s, c] of [
      [180, 440, 1.5, '#a81d17'],
      [330, 300, 1, '#14444c'],
      [210, 190, 0.66, '#1a1512'],
    ] as const) {
      q.save();
      q.translate(x, y);
      q.rotate(-0.3);
      q.scale(s, s);
      shape(q, 'rgba(255,248,220,.75)', [-60, -7], [-330, -2], [-330, 2], [-60, 7]);
      shape(q, c, [-90, -12], [30, -22], [118, 4], [30, 18], [-90, 14]);
      shape(q, c, [-84, -8], [-126, -62], [-50, -16]);
      shape(q, '#f8e8bd', [18, -20], [52, -14], [40, -2], [6, -4]);
      shape(q, c, [-30, 10], [-86, 56], [-4, 15]);
      q.restore();
    }
    shape(q, '#1a1512', [0, 566], [W, 566], [W, H], [0, H]);
    words(q, 'GRAND AERO', 660, 92, '#f0c36a', 430);
    words(q, 'ROUND THE HERALD', 712, 36, '#f8e8bd', 380);
    frame(q, '#1a1512');
  },
  (q) => {
    // STARLINE: the monorail coming straight at you
    sky(q, '#1d3557', '#3f6f8f', '#e9b27a');
    rays(q, 256, 300, 'rgba(255,235,190,.16)', 44);
    for (const [x, h] of [
      [30, 260],
      [92, 340],
      [400, 380],
      [470, 290],
      [350, 230],
      [150, 210],
    ] as const) {
      shape(
        q,
        '#152640',
        [x - 30, 620],
        [x - 30, 620 - h],
        [x, 580 - h],
        [x + 30, 620 - h],
        [x + 30, 620],
      );
    }
    shape(q, '#e8d6b0', [226, 330], [286, 330], [380, H], [132, H]);
    shape(q, '#9d2a1d', [246, 330], [266, 330], [300, H], [212, H]);
    q.fillStyle = '#e8ecec';
    q.beginPath();
    q.moveTo(150, 500);
    q.bezierCurveTo(130, 260, 210, 200, 256, 200);
    q.bezierCurveTo(302, 200, 382, 260, 362, 500);
    q.closePath();
    q.fill();
    shape(q, '#9d2a1d', [148, 440], [364, 440], [362, 500], [150, 500]);
    shape(q, '#12202e', [176, 340], [204, 262], [308, 262], [336, 340]);
    for (const x of [190, 322]) {
      disc(q, x, 400, 40, 'rgba(255,240,190,.35)');
      disc(q, x, 400, 21, '#fff3c8');
    }
    shape(q, '#14233b', [0, 600], [W, 600], [W, H], [0, H]);
    words(q, 'STARLINE', 686, 104, '#f3e3bd', 430);
    small(q, 'THE WHOLE CITY IN NINE MINUTES', 728, '#e9b27a');
    frame(q, '#f3e3bd');
  },
  (q) => {
    // VESPER ROOMS: a glass, a star, a dance floor
    sky(q, '#2a0f2c', '#5a1d44', '#0e0812');
    for (let i = 0; i < 9; i++) {
      for (let j = 0; j < 4; j++) {
        shape(
          q,
          (i + j) % 2 ? '#c98a3b' : '#160a18',
          [256 + (i - 4.5) * (34 + j * 16), 520 + j * 26],
          [256 + (i - 3.5) * (34 + j * 16), 520 + j * 26],
          [256 + (i - 3.5) * (50 + j * 16), 546 + j * 26],
          [256 + (i - 4.5) * (50 + j * 16), 546 + j * 26],
        );
      }
    }
    shape(q, '#f0cf8d', [120, 170], [392, 170], [262, 366], [250, 366]);
    shape(q, '#b8322a', [150, 200], [362, 200], [262, 350], [250, 350]);
    shape(q, '#f0cf8d', [250, 360], [262, 360], [266, 500], [246, 500]);
    shape(q, '#f0cf8d', [180, 500], [332, 500], [340, 514], [172, 514]);
    q.save();
    q.translate(330, 150);
    for (let i = 0; i < 8; i++) {
      q.rotate(TAU / 8);
      shape(q, '#fff1cf', [-5, -10], [0, i % 2 ? -46 : -86], [5, -10]);
    }
    q.restore();
    words(q, 'VESPER', 676, 116, '#f0cf8d', 400);
    small(q, 'ROOMS  ·  DANCING ON THE NINETIETH FLOOR', 722, '#e7a9b0', 430);
    frame(q, '#c98a3b');
  },
];
