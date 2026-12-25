import {
  type BufferGeometry,
  Group,
  Mesh,
  MeshBasicNodeMaterial,
  TorusGeometry,
  AdditiveBlending,
  type Material,
  type Vector3,
} from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Kit } from '../city/kit';
import { airFade, lightOnly, U } from '../engine/air';
import { T } from '../engine/tsl';
import { lineWidth, neonLine } from './signs';
const {
  vec3,
  sin,
  smoothstep,
  length,
  positionWorld,
  positionLocal,
  cameraPosition,
  abs,
  dot,
  normalView,
} = T;
interface Gate {
  section: number;
  name: string;
  at: readonly [number, number, number];
  turn: number;
}
/** A ring of light near each landmark. To fly through one is to go back to that part of the page. */
/** They stand a little aside: whoever simply flies ahead from a stop must not be sent straight back (tools/flight.mjs checks it). */
export const GATES: readonly Gate[] = [
  { section: 0, name: 'HOME', at: [-44, 384, 1105], turn: 0.4 },
  { section: 1, name: 'EXPERIENCE', at: [22, 303, 668], turn: -0.5 },
  { section: 2, name: 'PROJECTS', at: [214, 106, 134], turn: Math.PI / 2 },
  { section: 3, name: 'SKILLS', at: [92, 366, -700], turn: -0.9 },
  { section: 4, name: 'CONTACT', at: [-262, 498, -236], turn: 1.2 },
];
const R = 8.5;
export class Gates {
  readonly group = new Group();
  private bin: { dispose(): void }[] = [];
  private away: boolean[] = [];
  constructor() {
    const m = new MeshBasicNodeMaterial({
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
    });
    lightOnly(m);
    const ripple = sin(length(positionLocal.xy).mul(1.6).sub(U.time.mul(3)))
      .mul(0.18)
      .add(0.85);
    m.colorNode = vec3(1.5, 0.86, 0.3)
      .mul(
        abs(dot(normalView, vec3(0, 0, 1)))
          .mul(0.7)
          .add(0.4),
      )
      .mul(ripple)
      .mul(airFade().pow(0.6))
      .mul(smoothstep(3, 12, length(positionWorld.sub(cameraPosition))));
    this.bin.push(m);
    for (const g of GATES) {
      const parts: BufferGeometry[] = [];
      for (const [r, w] of [
        [R, 0.3],
        [R - 1, 0.07],
        [R + 0.9, 0.1],
      ] as const) {
        const t = new TorusGeometry(r, w, 8, 72);
        t.deleteAttribute('uv');
        parts.push(t.toNonIndexed());
      }
      const text: BufferGeometry[] = [];
      neonLine(new Kit(), text, g.name, -lineWidth(g.name, 2.4) / 2, R + 2, 2.4, false, 0.05);
      for (const t of text) {
        for (const k of Object.keys(t.attributes)) {
          if (k !== 'position' && k !== 'normal') t.deleteAttribute(k);
        }
      }
      parts.push(...text.map((t) => (t.index ? t.toNonIndexed() : t)));
      const all = mergeGeometries(parts)!;
      const q = new Mesh(all, m as Material);
      q.position.set(...g.at);
      q.rotation.y = g.turn;
      q.renderOrder = 26;
      this.group.add(q);
      this.bin.push(all);
    }
    this.group.visible = false;
  }
  /** Opens the gates. One that the car already stands in works only after it has left. */
  open(on: boolean, at?: Vector3): void {
    this.group.visible = on;
    if (at) this.away = this.group.children.map((g) => g.position.distanceTo(at) > R * 3);
  }
  /** The section whose gate the car is in, or -1. */
  entered(p: Vector3): number {
    for (const [i, g] of this.group.children.entries()) {
      const d = g.position.distanceTo(p);
      if (d > R * 3) this.away[i] = true;
      else if (d < R * 0.95 && this.away[i]) return GATES[i]!.section;
    }
    return -1;
  }
  dispose(): void {
    this.bin.forEach((b) => b.dispose());
    this.group.removeFromParent();
  }
}
