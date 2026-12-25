import {
  CanvasTexture,
  Group,
  Mesh,
  MeshStandardNodeMaterial,
  PlaneGeometry,
  SRGBColorSpace,
} from 'three/webgpu';
import { IN, piece } from './shell';
import { streetLight } from '../../../engine/air';
import type { Kit } from '../../kit';
import { Rng } from '../../../engine/rng';
import { bush, tree } from '../../parts';
import { tube } from '../../form-parts';
import { T } from '../../../engine/tsl';

const { texture, float, positionWorld, normalWorld } = T;

/** Rug, plants, lamps, a coat on its hook. */
export function smallComforts(k: Kit, r: Rng): void {
  const rug = k.at(0.9, 0.004, -0.9, 0.05);
  for (const [w, d, y, s] of [
    [4.6, 3.1, 0.012, 'wool'],
    [4.2, 2.7, 0.0135, 'canvasCream'],
    [4.04, 2.54, 0.015, 'redEnamel'],
    [3.3, 1.8, 0.0165, 'tileTeal'],
    [3.12, 1.62, 0.018, 'wool'],
  ] as const) {
    k.flat('solid', -w / 2, -d / 2, w / 2, d / 2, y, {
      surf: s === 'redEnamel' ? 'brickRed' : s === 'tileTeal' ? 'plasterBlue' : s,
      ao: [IN, IN],
    });
  }
  for (let i = -3; i <= 3; i++) {
    const u = k.at(i * 0.44, 0, 0, Math.PI / 4);
    k.flat('solid', -0.13, -0.13, 0.13, 0.13, 0.0195, {
      surf: i % 2 ? 'canvasCream' : 'plasterOchre',
      ao: [IN, IN],
    });
    u();
  }
  for (let i = 0; i < 60; i++) {
    for (const e of [-1, 1]) {
      piece(k, 'canvasCream', e * 2.36, 0.002, (i / 59 - 0.5) * 3.06, 0.12, 0.006, 0.012, IN, 'b');
    }
  }
  rug();
  k.lathe(
    'ceramic',
    -3.9,
    -3.4,
    [
      [0.2, 0],
      [0.27, 0.36],
      [0.25, 0.4],
      [0.23, 0.36],
    ],
    24,
    { ao: [IN, IN] },
  );
  k.lathe(
    'soil',
    -3.9,
    -3.4,
    [
      [0.24, 0.35],
      [0.01, 0.35],
    ],
    18,
  );
  tree(k, -3.9, 0.3, -3.4, 2.9, r);
  for (const [x, z, y] of [
    [-2.2, -3.7, 4.9],
    [-0.9, -3.75, 5.2],
  ] as const) {
    for (const [a, b] of [
      [-0.09, 0],
      [0.09, 0.06],
      [0, -0.1],
    ] as const) {
      tube(k, [x, 6.0, z], [x + a, y, z + b], 0.004, 'canvasCream', 3);
    }
    k.lathe(
      'ceramic',
      x,
      z,
      [
        [0.03, y - 0.16],
        [0.12, y - 0.06],
        [0.13, y + 0.02],
      ],
      16,
      { ao: [IN, IN] },
    );
    for (let i = 0; i < 5; i++) {
      bush(
        k,
        x + r.range(-0.1, 0.1),
        y - i * 0.19,
        z + r.range(-0.08, 0.08),
        0.19 - i * 0.022,
        r,
        5,
      );
    }
  }
  // wall lamps in brass, and a standing lamp by the bed
  for (const [x, z, n] of [
    [-5.38, 1.35, [1, 0]],
    [0.6, 4.38, [0, -1]],
  ] as const) {
    const X = x + n[0]! * 0.12;
    const Z = z + n[1]! * 0.12;
    piece(
      k,
      'brass',
      x + n[0]! * 0.02,
      1.95,
      z + n[1]! * 0.02,
      n[0] ? 0.03 : 0.1,
      0.26,
      n[0] ? 0.1 : 0.03,
      0.9,
    );
    k.lathe(
      'brass',
      X,
      Z,
      [
        [0.02, 2.0],
        [0.055, 2.06],
        [0.06, 2.08],
      ],
      14,
      { ao: [0.9, 0.9] },
    );
    k.lathe(
      'darkSteel',
      X,
      Z,
      [
        [0.055, 2.08],
        [0.075, 2.16],
        [0.06, 2.26],
        [0.02, 2.3],
      ],
      14,
      { relief: 11 },
      true,
      'lamp',
    );
  }
}

/** A travel poster for an airline that never was. */
export function wallPoster(group: Group, bin: { dispose(): void }[]): void {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 720;
  const x = c.getContext('2d')!;
  const g = x.createLinearGradient(0, 0, 0, 720);
  g.addColorStop(0, '#123a4a');
  g.addColorStop(0.55, '#c9683a');
  g.addColorStop(1, '#f0c27a');
  x.fillStyle = g;
  x.fillRect(0, 0, 512, 720);
  x.strokeStyle = 'rgba(255,240,210,.5)';
  x.lineWidth = 10;
  for (let i = 0; i < 9; i++) {
    x.beginPath();
    x.moveTo(256, 520);
    x.lineTo(
      256 + Math.cos(Math.PI * (1 + i / 8)) * 520,
      520 + Math.sin(Math.PI * (1 + i / 8)) * 520,
    );
    x.stroke();
  }
  x.fillStyle = '#f7e2b4';
  x.beginPath();
  x.arc(256, 430, 96, 0, 7);
  x.fill();
  x.strokeStyle = '#8b2f22';
  x.lineWidth = 15;
  x.beginPath();
  x.ellipse(256, 430, 178, 36, -0.32, 0, 7);
  x.stroke();
  x.fillStyle = '#1b2329';
  for (const [a, w, h] of [
    [20, 60, 150],
    [90, 44, 210],
    [144, 70, 120],
    [330, 58, 180],
    [398, 40, 250],
    [448, 58, 140],
  ] as const) {
    x.fillRect(a, 600 - h, w, h + 20);
  }
  x.fillRect(0, 590, 512, 130);
  x.fillStyle = '#f3d9a2';
  x.textAlign = 'center';
  x.font = '74px Federo';
  x.fillText('ORBIT AIR', 256, 668);
  x.font = '24px Federo';
  x.fillText('HALCYON TO THE HIGH CITIES', 256, 702);
  x.fillStyle = '#f6ecd8';
  x.beginPath();
  x.moveTo(90, 250);
  x.lineTo(330, 176);
  x.lineTo(420, 128);
  x.lineTo(398, 184);
  x.lineTo(196, 292);
  x.closePath();
  x.fill();
  x.fillStyle = '#b4402c';
  x.beginPath();
  x.moveTo(236, 232);
  x.lineTo(180, 330);
  x.lineTo(286, 236);
  x.fill();
  const t = new CanvasTexture(c);
  const m = new MeshStandardNodeMaterial();
  const s = texture(t).rgb;
  const geo = new PlaneGeometry(1.0, 1.4);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 8;
  m.colorNode = s.mul(0.75);
  m.roughnessNode = float(0.7);
  m.metalnessNode = float(0);
  m.aoNode = float(IN);
  m.emissiveNode = s.mul(streetLight(positionWorld, normalWorld)).mul(IN);
  const q = new Mesh(geo, m);
  q.position.set(-0.75, 2.45, 4.37);
  q.rotation.y = Math.PI;
  group.add(q);
  bin.push(t, m, geo);
}
