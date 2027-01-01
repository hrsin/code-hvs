import { Group } from 'three/webgpu';
import type { SceneContent as Content } from '../../sections';
import { Rng } from '../../engine/rng';
import { drums } from '../designs4';
import type { Kit } from '../kit';
import type { Mats } from '../block';
import { SKINS } from '../skins';
import { Billboard } from './billboard';
import { standMetal } from './billboard-frame';

const TOWER = { x: 97, z: 600, w: 90, h: 420 } as const;
/** The billboard looks towards where the visitor stops. */
const TURN = Math.atan2(-114, 132);

/** Experience: a round tower of dark granite ribbed in bronze, with the roles on a screw thread of glass panes round its second drum. */
export class Ledger {
  readonly group = new Group();
  readonly board: Billboard;
  constructor(k: Kit, m: Mats, c: Content) {
    const { x, z, w, h } = TOWER;
    const back = k.at(x, 0, z);
    drums(k, {
      w,
      d: w,
      h,
      skin: { ...SKINS.dark, metal: 'bronze', lit: 1.2 },
      crown: 'bronze',
      steps: 4,
      mast: false,
      rng: new Rng(7),
      lod: 1,
    });
    // bronze ribs climb between the columns, and a bronze collar with warm lamps marks each setback
    for (const [y0, to, share] of [
      [0, 0.46, 0.5],
      [0.46, 0.78, 0.4],
      [0.78, 1, 0.3],
    ] as const) {
      const r = w * share * 1.015;
      for (let i = 0; i < 16; i++) {
        const a = ((i + 0.5) / 16) * Math.PI * 2;
        for (const e of [-0.055, 0.055]) {
          k.lathe(
            'bronze',
            Math.cos(a + e) * r,
            Math.sin(a + e) * r,
            [
              [0.62, h * y0 + 3],
              [0.62, h * to - 2],
              [0.1, h * to],
            ],
            5,
            { drip: 2 },
          );
        }
      }
      const y = h * to + 1.4;
      const q = w * share * 1.1;
      k.lathe(
        'bronze',
        0,
        0,
        [
          [q, y - 2.2],
          [q * 1.02, y - 1.6],
          [q * 1.02, y - 0.3],
          [q, y],
        ],
        48,
        { drip: 0.2 },
      );
      for (let i = 0; i < 32; i++) {
        const a = (i / 32) * Math.PI * 2;
        k.box('bronze', Math.cos(a) * q * 0.96, y, Math.sin(a) * q * 0.96, 1.1, 0.7, 1.1);
        k.box(
          'darkSteel',
          Math.cos(a) * q * 0.96,
          y + 0.7,
          Math.sin(a) * q * 0.96,
          0.7,
          0.12,
          0.7,
          { relief: 1 },
          '',
          'lamp',
        );
      }
    }
    // a bronze crown of fins round the last drum
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const u = k.at(Math.cos(a) * w * 0.25, h, Math.sin(a) * w * 0.25, Math.PI / 2 - a);
      k.box('bronze', 0, 0, 0, 1, 16 + (i % 2) * 8, 5, { drip: 0.4 });
      k.box('bronze', 0, 16 + (i % 2) * 8, -0.6, 0.7, 5, 2.6);
      u();
    }
    back();
    const turned = k.at(x, 0, z, TURN);
    standMetal(k);
    turned();
    this.board = new Billboard(c, m);
    this.board.group.position.set(x, 0, z);
    this.board.group.rotation.y = TURN;
    this.group.add(this.board.group);
  }
  dispose(): void {
    this.board.dispose();
    this.group.removeFromParent();
  }
}
