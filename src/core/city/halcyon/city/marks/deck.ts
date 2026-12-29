import {
  AdditiveBlending,
  type BufferGeometry,
  type Camera,
  CylinderGeometry,
  Group,
  Mesh,
  MeshBasicNodeMaterial,
} from 'three/webgpu';
import { Panels } from './panels';
import { buildSign, type Neon } from '../../life/signs';
import { RaceCar } from '../../life/e16';
import { Kit } from '../kit';
import { geometries } from '../kit-geometry';
import type { Mats } from '../block';
import type { Shared } from '../../engine/solid';
import type { SceneContent as Content } from '../../sections';
import { DECK, FRONT, H, PANEL, ROOF } from './deck/plan';
import { Rng } from '../../engine/rng';
import { deckFrame, deckRoof } from './deck/frame';
import { workshop } from './deck/shop';
import { tube } from '../form-parts';
import { airFade, lightOnly, U } from '../../engine/air';
import { T } from '../../engine/tsl';
import { deckBuilding, deckGate } from './deck/around';

const { uv, vec3, abs, normalView, exp, smoothstep, sin } = T;

/** Projects: an open workshop hung over Foundry Avenue, with the E16 on its turntable and five live panels behind it. */
export class Deck {
  readonly group = new Group();
  readonly panels: Panels;
  readonly neon: Neon[];
  readonly car: RaceCar;
  private stand = new Group();
  private bin: { dispose(): void }[] = [];

  /** `k` holds the steelwork, seen from far off; `small` holds the tools and fittings. */
  constructor(k: Kit, small: Kit, m: Mats, shared: Shared, c: Content) {
    const [X, Y, Z] = DECK.at;
    const back = k.at(X, Y, Z);
    const b2 = small.at(X, Y, Z);
    const rng = new Rng(71);
    deckFrame(k);
    deckRoof(k);
    workshop(small, rng);
    back();
    b2();
    deckBuilding(k, rng);
    deckGate(k, rng);
    // the front panel stands straight behind the car as the visitor sees it, the others to either side
    const eye = FRONT;
    const slots = [0, 1, -1, 2, -2];
    this.panels = new Panels(
      c.projects,
      this.group,
      (slot) => {
        const a = eye - slot * 0.45;
        return {
          x: X + Math.sin(a) * DECK.arc,
          y: Y + PANEL,
          z: Z + Math.cos(a) * DECK.arc,
          look: [X, Y + PANEL, Z],
        };
      },
      DECK.arc,
    );
    slots.forEach((s) => {
      const a = eye + s * 0.45;
      const undo = k.at(X + Math.sin(a) * DECK.arc, Y, Z + Math.cos(a) * DECK.arc, a); // two bronze posts on splayed feet, a shelf the glass stands in, a rail between and a brace behind
      const low = PANEL - 1.7;
      for (const e of [-1, 1]) {
        k.box('bronze', e * 0.95, 0, 0.1, 0.18, 0.07, 1.0);
        k.box('bronze', e * 0.95, 0.07, 0.1, 0.24, 0.05, 0.3);
        k.box('bronze', e * 0.95, 0.12, 0.13, 0.11, low + 0.5, 0.09);
        k.box('brass', e * 0.95, low - 0.1, 0.04, 0.2, 0.14, 0.24);
        tube(k, [e * 0.95, 0.1, 0.52], [e * 0.95, low * 0.75, 0.15], 0.028, 'bronze', 6);
      }
      k.box('bronze', 0, low - 0.05, 0.05, 2.5, 0.05, 0.12);
      k.box('bronze', 0, 0.42, 0.13, 1.9, 0.05, 0.05);
      undo();
    });
    this.beam(X + Math.sin(eye) * DECK.arc, Y + PANEL + 1.84, Z + Math.cos(eye) * DECK.arc);

    // turntable: a brushed bronze rim round a steel plate, turning once in a minute and a half
    const s = new Kit();
    s.lathe(
      'bronze',
      0,
      0,
      [
        [2.7, 0],
        [2.7, 0.1],
        [2.66, 0.12],
        [2.46, 0.12],
      ],
      96,
      { drip: 0.1 },
    );
    s.lathe(
      'ironwork',
      0,
      0,
      [
        [2.46, 0.112],
        [0.4, 0.112],
      ],
      72,
      {},
    );
    s.lathe(
      'bronze',
      0,
      0,
      [
        [0.4, 0.12],
        [0.34, 0.13],
        [0.01, 0.13],
      ],
      40,
    );
    for (let i = 0; i < 24; i++) {
      const u = s.at(0, 0, 0, (i / 24) * Math.PI * 2);
      s.box('galvanised', 0, 0.112, 1.44, 0.018, 0.004, 1.98, {});
      s.lathe(
        'bronze',
        0,
        2.56,
        [
          [0.03, 0.12],
          [0.03, 0.132],
          [0.005, 0.134],
        ],
        6,
      );
      u();
    }
    for (const [b, g] of geometries(s)) {
      const q = new Mesh<BufferGeometry>(g, m[b]);
      q.castShadow = q.receiveShadow = true;
      this.stand.add(q);
      this.bin.push(g);
    }
    this.car = new RaceCar(
      shared,
      c.name
        .split(' ')
        .map((w) => w[0])
        .join('')
        .toUpperCase(),
    );
    this.car.group.position.y = 0.12;
    this.car.group.scale.setScalar(1);
    this.stand.add(this.car.group);
    this.stand.position.set(X, Y, Z);
    this.group.add(this.stand);
    const sign = buildSign(
      {
        text: 'FOUNDRY',
        size: 1.7,
        colour: [1, 0.36, 0.08],
        vertical: false,
        x: X - H - 0.9,
        y: Y + ROOF + 0.55,
        z: Z,
        turn: -Math.PI / 2,
      },
      m.solid,
    );
    this.group.add(sign.group);
    this.bin.push(sign);
    this.neon = sign.signs;
  }

  /** The thin beam that marks the front project from the air. */
  private beam(x: number, y: number, z: number): void {
    const g = new CylinderGeometry(0.16, 0.05, 40, 16, 1, true);
    const m = new MeshBasicNodeMaterial({
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
    });
    lightOnly(m);
    const v = uv().y;
    m.colorNode = vec3(0.32, 0.6, 1.2)
      .mul(abs(normalView.z).pow(2.2))
      .mul(exp(v.mul(-2.6)))
      .mul(smoothstep(0, 0.02, v))
      .mul(sin(U.time.mul(1.3)).mul(0.08).add(0.92))
      .mul(U.lamps.mul(0.85).add(0.15))
      .mul(1.5)
      .mul(airFade());
    const q = new Mesh(g, m);
    q.position.set(x, y + 20, z);
    q.renderOrder = 18;
    this.group.add(q);
    this.bin.push(g, m);
  }

  /** Whether the visitor stands here, so that the arc may turn by itself. */
  watched = false;
  private then = 0;
  update(t: number, cam: Camera): void {
    const dt = Math.min(0.1, Math.max(0, t - this.then));
    this.then = t;
    const near = cam.position.distanceToSquared(this.stand.position) < 90 ** 2;
    this.stand.rotation.y = 0.35 + t * 0.07;
    if (near) {
      this.panels.move(dt, this.watched);
      this.panels.update(t);
    }
  }
  dispose(): void {
    this.bin.forEach((b) => b.dispose());
    this.panels.dispose();
    this.car.dispose();
    this.group.removeFromParent();
  }
}
