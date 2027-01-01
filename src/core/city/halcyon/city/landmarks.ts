import {
  Box3,
  BundleGroup,
  Frustum,
  Group,
  Matrix4,
  Mesh,
  Vector3,
  type Camera,
} from 'three/webgpu';
import type { SceneContent as Content } from '../sections';
import type { Mats } from './block';
import type { Recorded } from '../engine/prepare';
import type { Shared } from '../engine/solid';
import { Deck } from './marks/deck';
import { Ledger } from './marks/ledger';
import { Room } from './marks/room';
import { heraldTower, ivoryTower } from './marks/skyline';
import { boilerCathedral } from './marks/cathedral';
import { CircuitTree } from './marks/tree';
import { Kit } from './kit';
import { geometries } from './kit-geometry';

export { DECK } from './marks/deck/plan';
export { TREE } from './marks/tree';
export { HERALD } from './marks/skyline';
export { ROOM } from './marks/room';

/** Metres within which a place is drawn even behind the camera, for its shadow. */
const ROUND = 200;

/** The places the visit is about, and two more for the skyline. Each lives in its own file under marks/. */
export class Landmarks {
  readonly group = new Group();
  deck!: Deck;
  ledger!: Ledger;
  tree!: CircuitTree;
  room!: Room;
  private layers: { group: BundleGroup; box: Box3; reach: number }[] = [];
  private bin: { dispose(): void }[] = [];
  private view = new Matrix4();
  private frustum = new Frustum();
  constructor(private m: Mats) {}
  /** Builds them one after another, with a stop after each so that the page can answer. */
  *build(c: Content, shared: Shared, slim = false): Generator<void> {
    const m = this.m;
    const kit = () => new Kit();
    const ledger = kit();
    const deck = kit();
    const tools = kit();
    const tree = kit();
    const tower = kit();
    const room = kit();
    const far = kit();
    const screens = kit();
    this.ledger = new Ledger(ledger, m, c);
    yield;
    this.deck = new Deck(deck, tools, m, shared, c);
    yield;
    this.tree = new CircuitTree(tree, c, slim);
    yield;
    this.room = new Room(tower, room, shared.scans);
    yield;
    heraldTower(far, slim);
    this.hoarding(screens, 322, 58, 153, 25, 38, 6, -Math.PI / 2 - 0.18);
    this.hoarding(screens, 392, 66, 106, 17, 44, 9, -Math.PI / 2 + 0.12);
    // each place is recorded on its own: what is behind the camera, or too small to see from here, is not drawn
    this.group.add(
      this.ledger.group,
      this.deck.group,
      this.tree.group,
      this.room.group,
      this.room.outside,
    );
    const ivory = kit();
    const boiler = kit();
    ivoryTower(ivory);
    yield;
    boilerCathedral(boiler);
    yield;
    for (const k of [ledger, deck, tree, tower, far, screens, ivory, boiler]) {
      this.layer(k, Infinity);
      yield;
    }
    this.layer(tools, 260);
    yield;
    this.layer(room, 130);
  }
  private layer(k: Kit, reach: number): void {
    const group = new BundleGroup();
    const box = new Box3();
    for (const [b, g] of geometries(k)) {
      const q = new Mesh(g, this.m[b]);
      q.castShadow = q.receiveShadow = b !== 'lamp';
      q.frustumCulled = false;
      group.add(q);
      this.bin.push(g);
      box.union(g.boundingBox!);
    }
    this.group.add(group);
    this.layers.push({ group, box, reach });
  }

  /** A great moving screen on a steel frame beside Foundry Avenue, showing picture 6 to 9 (engine/extras.ts). */
  private hoarding(
    k: Kit,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    picture: number,
    turn: number,
  ): void {
    const back = k.at(x, 0, z, turn);
    k.box('blackSteel', 0, y - 1, -1.4, w + 2, h + 2, 2, {}, '');
    k.wall('lamp', [-w / 2, y, 0], [1, 0, 0], [0, 0, 1], w, h, {
      relief: picture,
      seedA: Math.round(x) % 200,
    });
    for (const e of [-0.36, 0.36]) {
      k.box('blackSteel', e * w, 0, -3.4, 1.6, y + h * 0.8, 1.6, {});
      for (let i = 1; i < 4; i++) {
        k.box('heatTitanium', e * w, y + (h * i) / 4, -2.6, 0.8, 0.8, 2.6, {}, '');
      }
    }
    for (const t of [0.2, 0.55]) {
      k.box('galvanised', 0, y * t + 4, -3.4, w * 0.74, 0.9, 0.9, {}, '');
    }
    k.box('galvanised', 0, y - 2, 1, w + 2, 0.3, 2.4, {}, '');
    back();
  }

  /** Every recorded part, and from where it is shown. */
  *recorded(): Generator<Recorded> {
    for (const { group, box, reach } of this.layers) {
      yield { host: group, groups: [group], box, reach, round: ROUND };
    }
  }
  /** Draws everything for one frame, so that every shader is built during loading. */
  warm = false;
  update(t: number, cam: Camera): void {
    this.view.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    this.frustum.setFromProjectionMatrix(this.view, cam.coordinateSystem, cam.reversedDepth);
    for (const l of this.layers) {
      const d = l.box.distanceToPoint(cam.position);
      l.group.visible =
        this.warm || (d < l.reach && (d < ROUND || this.frustum.intersectsBox(l.box)));
    }
    this.deck.group.visible =
      this.warm ||
      cam.position.distanceToSquared(this.deck.car.group.getWorldPosition(this.at)) < 520 ** 2;
    this.room.group.visible =
      this.warm || cam.position.distanceToSquared(this.room.group.position) < 130 ** 2;
    this.deck.update(t, cam);
    this.tree.skills.update(Math.max(0, t - this.last));
    this.last = t;
    this.room.update(t, cam);
  }
  private at = new Vector3();
  private last = 0;
  dispose(): void {
    this.bin.forEach((b) => b.dispose());
    this.deck.dispose();
    this.ledger.dispose();
    this.tree.dispose();
    this.room.dispose();
    this.group.removeFromParent();
  }
}
