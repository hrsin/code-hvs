/**
 * The rooftop command deck (Brief §4): our own tower (city shader, so it has windows when seen
 * from below), a dark steel deck slab, iron railing posts with brass caps and a brass top rail,
 * and glowing floor light strips along the edges. Posts and caps are instanced.
 */
import {
  BoxGeometry,
  BufferAttribute,
  CylinderGeometry,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Quaternion,
  Vector3,
  type BufferGeometry,
} from 'three';
import { markBloom } from '../postfx';
import type { SceneTheme } from '../types';
import { createCityMaterial, type CityUniforms } from './cityMaterial';
import { DECK, STREET_Y } from './layout';
import type { WorldContext, WorldPart } from './types';

const RAIL_H = 1.1;
const POST_GAP = 1.6;
const STRIP = 0.06;

/** Constant per-vertex seed/lit so a plain Mesh can use the instanced city shader. */
function withCityAttributes(g: BufferGeometry, seed: number, lit: number): BufferGeometry {
  const n = g.getAttribute('position').count;
  g.setAttribute('aSeed', new BufferAttribute(new Float32Array(n).fill(seed), 1));
  g.setAttribute('aLit', new BufferAttribute(new Float32Array(n).fill(lit), 1));
  return g;
}

function freeze(mesh: Mesh | InstancedMesh): void {
  mesh.updateMatrix();
  mesh.matrixAutoUpdate = false;
}

export function createDeck(ctx: WorldContext, city: CityUniforms): WorldPart {
  const w = DECK.maxX - DECK.minX;
  const d = DECK.maxZ - DECK.minZ;
  const cx = (DECK.maxX + DECK.minX) / 2;
  const cz = (DECK.maxZ + DECK.minZ) / 2;

  // Our tower: from the street up to just under the slab.
  const tower = new Mesh(
    withCityAttributes(
      new BoxGeometry(w + 2, -STREET_Y - 0.4, d + 2).translate(0, 0.5 * (-STREET_Y - 0.4), 0),
      0.42,
      0.3,
    ),
    createCityMaterial(city),
  );
  tower.position.set(cx, STREET_Y, cz);
  tower.name = 'home-tower';
  freeze(tower);
  markBloom(tower);

  const steel = new MeshStandardMaterial({ roughness: 0.55, metalness: 0.6 });
  const slab = new Mesh(new BoxGeometry(w + 2, 0.4, d + 2), steel);
  slab.position.set(cx, -0.2, cz);
  slab.name = 'deck-slab';
  freeze(slab);

  const iron = new MeshStandardMaterial({ roughness: 0.6, metalness: 0.75 });
  const brass = new MeshStandardMaterial({ roughness: 0.32, metalness: 0.9 });

  // Railing runs: front edge and both sides (the back stays open to the stair core).
  const runs: Array<[Vector3, Vector3]> = [
    [new Vector3(DECK.minX, 0, DECK.minZ), new Vector3(DECK.maxX, 0, DECK.minZ)],
    [new Vector3(DECK.minX, 0, DECK.minZ), new Vector3(DECK.minX, 0, DECK.maxZ)],
    [new Vector3(DECK.maxX, 0, DECK.minZ), new Vector3(DECK.maxX, 0, DECK.maxZ)],
  ];
  const posts: Vector3[] = [];
  for (const [a, b] of runs) {
    const n = Math.ceil(a.distanceTo(b) / POST_GAP);
    for (let i = 0; i <= n; i++) posts.push(a.clone().lerp(b, i / n));
  }
  const postMesh = new InstancedMesh(
    new BoxGeometry(0.08, RAIL_H, 0.08).translate(0, RAIL_H / 2, 0),
    iron,
    posts.length,
  );
  const capMesh = new InstancedMesh(new BoxGeometry(0.14, 0.06, 0.14), brass, posts.length);
  const m = new Matrix4();
  const q = new Quaternion();
  const one = new Vector3(1, 1, 1);
  posts.forEach((p, i) => {
    postMesh.setMatrixAt(i, m.compose(p, q, one));
    capMesh.setMatrixAt(i, m.compose(new Vector3(p.x, RAIL_H + 0.03, p.z), q, one));
  });

  // Rails: brass top rail, iron mid rail, and a glowing floor strip along each run.
  const railGeo = new CylinderGeometry(0.035, 0.035, 1, 10).rotateZ(Math.PI / 2);
  const midGeo = new CylinderGeometry(0.018, 0.018, 1, 6).rotateZ(Math.PI / 2);
  const stripGeo = new BoxGeometry(1, STRIP, STRIP);
  const glow = new MeshBasicMaterial({ toneMapped: false });
  const top = new InstancedMesh(railGeo, brass, runs.length);
  const mid = new InstancedMesh(midGeo, iron, runs.length);
  const strips = new InstancedMesh(stripGeo, glow, runs.length + 1);
  const s = new Vector3();
  const yaw = new Quaternion();
  runs.forEach(([a, b], i) => {
    const len = a.distanceTo(b);
    const c = a.clone().add(b).multiplyScalar(0.5);
    yaw.setFromAxisAngle(new Vector3(0, 1, 0), Math.atan2(-(b.z - a.z), b.x - a.x));
    top.setMatrixAt(i, m.compose(new Vector3(c.x, RAIL_H + 0.06, c.z), yaw, s.set(len, 1, 1)));
    mid.setMatrixAt(i, m.compose(new Vector3(c.x, RAIL_H * 0.5, c.z), yaw, s.set(len, 1, 1)));
    // Strip sits just inside the railing on the floor.
    const inward = new Vector3(cx - c.x, 0, cz - c.z).normalize().multiplyScalar(0.35);
    strips.setMatrixAt(
      i,
      m.compose(
        new Vector3(c.x + inward.x, STRIP / 2, c.z + inward.z),
        yaw,
        s.set(len - 0.7, 1, 1),
      ),
    );
  });
  // Back edge strip (no railing there).
  strips.setMatrixAt(
    runs.length,
    m.compose(new Vector3(cx, STRIP / 2, DECK.maxZ - 0.35), q, s.set(w - 0.7, 1, 1)),
  );
  markBloom(strips);

  for (const mesh of [postMesh, capMesh, top, mid, strips]) {
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
    freeze(mesh);
  }
  ctx.root.add(tower, slab, postMesh, capMesh, top, mid, strips);

  const applyTheme = (t: SceneTheme) => {
    steel.color.set(t.palette.concrete);
    iron.color.set(t.palette.iron);
    brass.color.set(t.palette.brass);
    glow.color.set(t.palette.primary).multiplyScalar(1.6);
  };
  applyTheme(ctx.theme);
  return { applyTheme };
}
