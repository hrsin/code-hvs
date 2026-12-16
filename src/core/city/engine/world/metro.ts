import * as THREE from 'three';
import { crossStreetZ, Z_STREET0, Z_PERIOD } from '../layout';
import { FLIGHT_WINDOWS } from '../timeline';
import { clamp, mulberry32 } from '../util';
import type { Part } from '../types';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { grainMap, smudgeMap } from './detail';
import { tiled, type TexSet } from '../textures';

/** What you see through a car window: warm ceiling strips, yellow grab poles, bench backs. */
function interiorTexture(): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 64;
  const g = c.getContext('2d')!;
  const grad = g.createLinearGradient(0, 0, 0, 64);
  grad.addColorStop(0, '#6b4a26');
  grad.addColorStop(0.5, '#2e2216');
  grad.addColorStop(1, '#120d09');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 64);
  g.fillStyle = '#ffd9a0';
  g.fillRect(0, 4, 128, 3); // ceiling light strip
  g.fillStyle = '#c99a2a';
  for (const x of [22, 70, 108]) g.fillRect(x, 6, 2, 58); // grab poles
  g.fillRect(0, 16, 128, 1.5);
  g.fillStyle = '#0d1a26';
  g.fillRect(0, 44, 128, 12); // bench backs
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** LED destination board: red dot-matrix text, original line name. */
function destinationTexture(): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 96;
  const g = c.getContext('2d')!;
  g.fillStyle = '#080203';
  g.fillRect(0, 0, 512, 96);
  g.font = '700 54px "Chakra Petch", sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = '#ff3a26';
  g.fillText('LINE 7 ▸ PLAZA', 256, 50);
  // dot-matrix mask
  g.globalCompositeOperation = 'destination-in';
  g.fillStyle = '#000';
  for (let yy = 0; yy < 96; yy += 4) for (let xx = 0; xx < 512; xx += 4) g.fillRect(xx, yy, 3, 3);
  g.globalCompositeOperation = 'destination-over';
  g.fillStyle = '#080203';
  g.fillRect(0, 0, 512, 96);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// An elevated metro down the middle of the avenue: a double-track viaduct on slim pillars, with
// dashed neon along its edges, two island stations, and two trains.
//  - The through train loops the whole line on its own clock.
//  - The escort train is driven by the scroll: it waits at station A while "About" is read,
//    leaves as the visitor scrolls on, and pulls into station B by the plaza. The camera rides
//    beside it for that leg (see rig.ts), so the flight and the train move as one.

export const METRO = {
  y: 42, // top of the deck
  track: 3.6, // track centre offset from the avenue axis (escort on +x, through train on -x)
  z0: 330, // north end (behind the opening camera)
  z1: -1480, // south end
  stationA: -180, // escort train's head stops here
  stationB: -400,
  cars: 3,
  carL: 15,
};

const smoother = (x: number) => x * x * x * (x * (x * 6 - 15) + 10);

/** Leg progress 0..1 of the about → projects flight (linear in scroll). */
export function escortLeg(T: number): number {
  const w = FLIGHT_WINDOWS[1];
  return clamp((T - w.start) / (w.end - w.start));
}

/** z of the escort train's head for scroll position T. */
export function escortHead(T: number): number {
  const u = smoother(clamp((escortLeg(T) - 0.12) / 0.76));
  return METRO.stationA + (METRO.stationB - METRO.stationA) * u;
}

function nearCrossStreet(z: number, margin: number): boolean {
  const k = Math.round((Z_STREET0 - z) / Z_PERIOD);
  return Math.abs(z - crossStreetZ(k)) < margin;
}

export function createMetro(seed: number, metal?: TexSet): Part {
  const rng = mulberry32(seed ^ 0x3e7);
  const group = new THREE.Group();
  group.name = 'metro';
  const { y, track, z0, z1 } = METRO;
  const L = z0 - z1;
  const zc = (z0 + z1) / 2;
  const o = new THREE.Object3D();

  const concrete = new THREE.MeshStandardMaterial({
    color: '#202229',
    roughness: 0.8,
    metalness: 0.15,
  });
  const steel = new THREE.MeshStandardMaterial({
    color: '#2b2f3a',
    roughness: 0.35,
    metalness: 0.9,
  });
  const glowC = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0.3, 2.0, 2.8),
    toneMapped: false,
  });
  const glowM = new THREE.MeshBasicMaterial({
    color: new THREE.Color(2.4, 0.25, 1.6),
    toneMapped: false,
  });
  const warm = new THREE.MeshBasicMaterial({
    color: new THREE.Color(2.2, 1.75, 1.2),
    toneMapped: false,
  });
  const canopy = new THREE.MeshStandardMaterial({
    color: '#15161b',
    roughness: 0.85,
    metalness: 0.1,
    envMapIntensity: 0.2,
  });

  // ---------- viaduct ----------
  const deck = new THREE.Mesh(new THREE.BoxGeometry(11, 1.6, L), concrete);
  deck.position.set(0, y - 0.8, zc);
  group.add(deck);
  for (const side of [-1, 1]) {
    // parapet + a continuous cyan line under the lip
    const par = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.9, L), concrete);
    par.position.set(side * 5.35, y + 0.45, zc);
    group.add(par);
    const line = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.08, L), glowC);
    line.position.set(side * 5.53, y - 1.45, zc);
    group.add(line);
  }
  for (const tx of [-track, track]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.35, L), steel);
    rail.position.set(tx, y + 0.18, zc);
    group.add(rail);
  }
  // dashed magenta lights along both parapets
  const dashN = Math.floor(L / 6) * 2;
  const dashes = new THREE.InstancedMesh(new THREE.BoxGeometry(0.08, 0.1, 2.2), glowM, dashN);
  let n = 0;
  for (let z = z1 + 3; z < z0 - 3 && n < dashN - 1; z += 6) {
    for (const side of [-1, 1]) {
      o.position.set(side * 5.55, y + 0.75, z);
      o.updateMatrix();
      dashes.setMatrixAt(n++, o.matrix);
    }
  }
  dashes.count = n;
  dashes.computeBoundingSphere();
  group.add(dashes);

  // pillars: a column on the avenue's centre line with a cross-head, clear of every intersection
  const pillarMs: THREE.Matrix4[] = [];
  const headMs: THREE.Matrix4[] = [];
  for (let z = z0 - 20; z > z1 + 10; z -= 36) {
    if (nearCrossStreet(z, 14)) continue;
    o.position.set(0, 0, z);
    o.updateMatrix();
    pillarMs.push(o.matrix.clone());
    o.position.set(0, y - 2.2, z);
    o.updateMatrix();
    headMs.push(o.matrix.clone());
  }
  const pillars = new THREE.InstancedMesh(
    new THREE.BoxGeometry(1.3, y - 1.6, 1.3).translate(0, (y - 1.6) / 2, 0),
    concrete,
    pillarMs.length,
  );
  const heads = new THREE.InstancedMesh(
    new THREE.BoxGeometry(9, 1.4, 2.2),
    concrete,
    headMs.length,
  );
  pillarMs.forEach((m, i) => pillars.setMatrixAt(i, m));
  headMs.forEach((m, i) => heads.setMatrixAt(i, m));
  for (const m of [pillars, heads]) {
    m.computeBoundingSphere();
    group.add(m);
  }

  // ---------- stations: island platform between the tracks, canopy, warm light ----------
  for (const sz of [METRO.stationA, METRO.stationB]) {
    const len = METRO.cars * METRO.carL + 14;
    const mid = sz + len / 2 - 6;
    const plat = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.0, len), concrete);
    plat.position.set(0, y + 0.5, mid);
    group.add(plat);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.3, len), canopy);
    roof.position.set(0, y + 5.4, mid);
    group.add(roof);
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.05, len - 4), warm);
    strip.position.set(0, y + 5.2, mid);
    group.add(strip);
    for (const side of [-1, 1]) {
      const edge = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, len), glowC);
      edge.position.set(side * 1.72, y + 1.02, mid);
      group.add(edge);
    }
    for (let k = -1; k <= 1; k++) {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.3, 4.4, 0.3), steel);
      col.position.set(0, y + 3.2, mid + k * (len / 3));
      group.add(col);
    }
    // station sign: a magenta lightbox hanging under the canopy
    const sign = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.7, 4.5), glowM);
    sign.position.set(0, y + 4.5, mid);
    group.add(sign);
  }

  // ---------- trains ----------
  // Chunky faceted transit cars: a chamfered charcoal shell, amber side panels with big lit
  // windows, vent slots, a dark gangway between cars, roof equipment pods. The head car's cab
  // has a wide panoramic windscreen, twin round marker lamps, angled headlights and an LED
  // destination board. Every part is merged per material and instanced per car, so a whole
  // train is a handful of draw calls.
  const CL = METRO.carL - 0.9; // body length (the rest is the gangway)
  const shellMat = new THREE.MeshStandardMaterial({
    color: '#1e2026',
    roughness: 0.5,
    metalness: 0.45,
    envMapIntensity: 0.7,
  });
  shellMat.roughnessMap = smudgeMap(2);
  // a faint amber self-light stands in for street light bouncing up onto the panels at night
  const panelMat = new THREE.MeshStandardMaterial({
    color: '#d99a1c',
    roughness: 0.45,
    metalness: 0.2,
    envMapIntensity: 1.6,
    emissive: new THREE.Color(0.09, 0.05, 0.008),
  });
  panelMat.roughnessMap = smudgeMap(2);
  panelMat.bumpMap = grainMap(3);
  panelMat.bumpScale = 0.4;
  if (metal) {
    // Photo-scanned plate steel (2 m tile; the extruded parts' UVs are in metres): the shell
    // takes it fully, the painted panels borrow its dents and wear.
    const k = 1 / metal.size;
    shellMat.map = tiled(metal.diff, k);
    shellMat.color.set('#3a3d45');
    shellMat.normalMap = tiled(metal.nor, k);
    shellMat.roughnessMap = tiled(metal.rough, k);
    shellMat.roughness = 1;
    panelMat.normalMap = tiled(metal.nor, k);
    panelMat.normalScale.set(0.35, 0.35);
    panelMat.roughnessMap = tiled(metal.rough, k);
    panelMat.roughness = 0.85;
    panelMat.bumpMap = null;
  }
  const darkMat = new THREE.MeshStandardMaterial({
    color: '#0c0d10',
    roughness: 0.7,
    metalness: 0.3,
  });
  const winMat = new THREE.MeshStandardMaterial({
    color: '#06070a',
    roughness: 0.06,
    metalness: 0.1,
    envMapIntensity: 1.2,
    emissive: new THREE.Color(1, 1, 1),
    emissiveMap: interiorTexture(),
    emissiveIntensity: 1.1,
  });
  const lampW = new THREE.MeshBasicMaterial({
    color: new THREE.Color(2.4, 2.2, 1.9),
    toneMapped: false,
  });
  const lampA = new THREE.MeshBasicMaterial({
    color: new THREE.Color(2.6, 1.1, 0.35),
    toneMapped: false,
  });
  const lampR = new THREE.MeshBasicMaterial({
    color: new THREE.Color(2.4, 0.2, 0.12),
    toneMapped: false,
  });
  const signMat = new THREE.MeshBasicMaterial({
    map: destinationTexture(),
    color: new THREE.Color(2.2, 2.2, 2.2),
    toneMapped: false,
  });

  type Piece = [THREE.BufferGeometry, THREE.Material];
  const at = (
    g: THREE.BufferGeometry,
    px: number,
    py: number,
    pz: number,
    ry = 0,
    rx = 0,
    rz = 0,
  ) => {
    const m = new THREE.Matrix4()
      .makeRotationFromEuler(new THREE.Euler(rx, ry, rz))
      .setPosition(px, py, pz);
    return g.clone().applyMatrix4(m);
  };
  const merge = (pieces: Piece[]) => {
    const byMat = new Map<THREE.Material, THREE.BufferGeometry[]>();
    for (const [g, m] of pieces) {
      const flat = g.index ? g.toNonIndexed() : g;
      if (!flat.getAttribute('uv')) continue;
      for (const k of Object.keys(flat.attributes))
        if (!['position', 'normal', 'uv'].includes(k)) flat.deleteAttribute(k);
      if (!byMat.has(m)) byMat.set(m, []);
      byMat.get(m)!.push(flat);
    }
    return [...byMat].map(([m, gs]) => [mergeGeometries(gs)!, m] as Piece);
  };

  // Cross-section of the shell (x across, y up): tapered skirt, upright sides, chamfered roof.
  const section = new THREE.Shape();
  // (the chamfer bevel grows the outline by 0.12 m on every side: these are the inner numbers)
  const sec: [number, number][] = [
    [-1.23, 0.37],
    [1.23, 0.37],
    [1.56, 0.9],
    [1.56, 2.92],
    [1.1, 3.53],
    [-1.1, 3.53],
    [-1.56, 2.92],
    [-1.56, 0.9],
  ];
  sec.forEach(([x, yy], i) => (i ? section.lineTo(x, yy) : section.moveTo(x, yy)));
  const shellGeo = new THREE.ExtrudeGeometry(section, {
    depth: CL - 0.7,
    bevelEnabled: true,
    bevelThickness: 0.35,
    bevelSize: 0.12,
    bevelSegments: 1,
  });
  shellGeo.translate(0, 0, -(CL - 0.7) / 2);

  // One side's amber panel: chamfered front-top corner, as a thin extruded plate.
  const panelShape = new THREE.Shape();
  const pz0 = -CL / 2 + 0.55;
  const pz1 = CL / 2 - 0.55;
  [
    [pz0 + 0.9, 2.95],
    [pz1 - 0.9, 2.95],
    [pz1, 2.1],
    [pz1, 0.95],
    [pz0, 0.95],
    [pz0, 2.1],
  ].forEach(([zz, yy], i) => (i ? panelShape.lineTo(zz, yy) : panelShape.moveTo(zz, yy)));
  const panelGeo = new THREE.ExtrudeGeometry(panelShape, { depth: 0.05, bevelEnabled: false });
  panelGeo.rotateY(-Math.PI / 2); // shape x → +z... after rotation shape x maps to +z, depth to -x

  const carPieces: Piece[] = [[shellGeo, shellMat]];
  for (const side of [-1, 1]) {
    // panel plate on the flank
    const pg = panelGeo.clone();
    if (side < 0) pg.rotateY(Math.PI); // mirror to the other flank (the shape is symmetric in z)
    carPieces.push([at(pg, side * 1.73, 0, 0), panelMat]);
    // windows: four big panes and a door with a tall pane, each in a dark frame
    const wins: [number, number, number, number][] = [
      [-5.0, 1.9, 1.7, 1.0],
      [-3.0, 1.9, 1.7, 1.0],
      [-0.6, 1.75, 1.0, 1.4],
      [1.8, 1.9, 1.7, 1.0],
      [3.8, 1.9, 1.7, 1.0],
    ];
    for (const [zz, yy, w, hgt] of wins) {
      carPieces.push([
        at(new THREE.BoxGeometry(0.04, hgt + 0.16, w + 0.16), side * 1.755, yy + 0.35, zz),
        darkMat,
      ]);
      const pane = new THREE.PlaneGeometry(w, hgt);
      carPieces.push([at(pane, side * 1.78, yy + 0.35, zz, (side * Math.PI) / 2), winMat]);
    }
    // door seams
    for (const dz of [-1.18, -0.02])
      carPieces.push([at(new THREE.BoxGeometry(0.03, 1.9, 0.04), side * 1.765, 1.95, dz), darkMat]);
    // vent slots under the windows at both ends
    for (const vz of [-4.0, 2.8])
      for (let k = 0; k < 3; k++)
        carPieces.push([
          at(new THREE.BoxGeometry(0.03, 0.08, 2.6), side * 1.765, 1.25 + k * 0.18, vz),
          darkMat,
        ]);
    // a dim amber marker by the floor line
    carPieces.push([at(new THREE.BoxGeometry(0.03, 0.06, 0.4), side * 1.73, 0.78, -5.8), lampA]);
  }
  // roof pods and the gangway bellows to the next car
  for (const rz of [-3.2, 2.6])
    carPieces.push([at(new THREE.BoxGeometry(1.5, 0.35, 3.2), 0, 3.82, rz), shellMat]);
  const carParts = merge(carPieces);

  // Head cab (front at -z): windscreen, lamps, headlights, LED board.
  const zf = -CL / 2 - 0.02;
  const headPieces: Piece[] = [
    [at(new THREE.BoxGeometry(2.7, 1.55, 0.06), 0, 2.15, zf - 0.01), darkMat],
    [at(new THREE.PlaneGeometry(2.45, 1.3), 0, 2.15, zf - 0.05, Math.PI), winMat],
    [at(new THREE.PlaneGeometry(1.5, 0.26), 0, 3.25, zf - 0.05, Math.PI), signMat],
  ];
  for (const sx of [-1, 1]) {
    for (const k of [0, 1])
      headPieces.push([
        at(
          new THREE.CylinderGeometry(0.1, 0.1, 0.06, 18),
          sx * (0.98 + k * 0.24),
          3.22,
          zf - 0.04,
          0,
          Math.PI / 2,
        ),
        lampA,
      ]);
    headPieces.push([
      at(new THREE.BoxGeometry(0.62, 0.3, 0.06), sx * 1.18, 1.05, zf - 0.03, 0, 0, sx * 0.12),
      panelMat,
    ]);
    headPieces.push([
      at(new THREE.BoxGeometry(0.5, 0.18, 0.06), sx * 1.18, 1.05, zf - 0.06, 0, 0, sx * 0.12),
      lampW,
    ]);
  }
  const headParts = merge(headPieces);
  // Tail cab: same face, red lamps, no board text.
  const tailParts = merge(
    headPieces.map(
      ([g, m]) =>
        [
          g.clone().rotateY(Math.PI),
          m === lampW || m === lampA ? lampR : m === signMat ? darkMat : m,
        ] as Piece,
    ),
  );

  const makeTrain = (cars: number) => {
    const inst = (parts: Piece[], count: number) =>
      parts.map(([g, m]) => {
        const im = new THREE.InstancedMesh(g, m, count);
        im.frustumCulled = false;
        im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        im.userData.moving = true; // no baked sun shadow
        group.add(im);
        return im;
      });
    const body = inst(carParts, cars);
    const bellows = inst([[new THREE.BoxGeometry(2.4, 3.0, 1.1), darkMat]], Math.max(1, cars - 1));
    const head = inst(headParts, 1);
    const tail = inst(tailParts, 1);
    /** Head at z, running toward -z. */
    return (x: number, headZ: number) => {
      for (let i = 0; i < cars; i++) {
        o.position.set(x, y + 0.35, headZ + METRO.carL / 2 + i * METRO.carL);
        o.updateMatrix();
        for (const m of body) m.setMatrixAt(i, o.matrix);
        if (i === 0) for (const m of head) m.setMatrixAt(0, o.matrix);
        if (i === cars - 1) for (const m of tail) m.setMatrixAt(0, o.matrix);
        if (i < cars - 1) {
          o.position.set(x, y + 0.35 + 1.95, headZ + (i + 1) * METRO.carL);
          o.updateMatrix();
          bellows[0].setMatrixAt(i, o.matrix);
        }
      }
      for (const m of [...body, ...head, ...tail, ...bellows]) m.instanceMatrix.needsUpdate = true;
    };
  };
  const escort = makeTrain(METRO.cars);
  const through = makeTrain(4);
  const speed = 26 + rng() * 6;
  const loop = L + 4 * METRO.carL;

  return {
    object: group,
    update({ t, scroll }) {
      escort(track, escortHead(scroll));
      // the through train runs north → south, re-entering behind the opening camera
      through(-track, z0 - ((t * speed) % loop));
    },
  };
}
