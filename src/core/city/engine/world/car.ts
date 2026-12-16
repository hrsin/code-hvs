import * as THREE from 'three';
import { SITES } from '../layout';
import type { Part } from '../types';

// The projects plaza car: an open-wheel electric race car in the Formula Student mould, built
// to real dimensions (≈2.95 m long, 1.55 m wheelbase, 10" wheels). Tapered monocoque with a
// coral → red wrap, white nose top and black lower body; carbon wings with orange/red endplates;
// exposed wishbones, roll hoops, slick tyres. Lit like a car on display: one warm key with a
// real shadow and a cool rim light, nothing glowing.

/** Race number on the nose and the rear-wing endplates. */
export const RACE_NUMBER = 'E16';

// Car frame: +z forward, +y up, x across, ground at y = 0.
const FRONT_AXLE = 0.72;
const REAR_AXLE = -0.83;
const TRACK = 0.62; // half track
const TYRE_R = 0.235;

// ---------------------------------------------------------------------------------------------
// Geometry helpers

interface Section {
  z: number;
  hw: number; // half width
  hh: number; // half height
  y: number; // centre height
  p?: number; // superellipse exponent: 2 = ellipse, higher = squarer
}

/** Smooth body through rounded-rectangle cross-sections (front → back), closed at both ends. */
function loft(sections: Section[], segs = 40): THREE.BufferGeometry {
  const pos: number[] = [];
  const idx: number[] = [];
  for (const s of sections) {
    const p = s.p ?? 3;
    for (let i = 0; i < segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      const c = Math.cos(a);
      const sn = Math.sin(a);
      const x = s.hw * Math.sign(c) * Math.pow(Math.abs(c), 2 / p);
      const y = s.hh * Math.sign(sn) * Math.pow(Math.abs(sn), 2 / p);
      pos.push(x, s.y + y, s.z);
    }
  }
  for (let j = 0; j < sections.length - 1; j++) {
    for (let i = 0; i < segs; i++) {
      const a = j * segs + i;
      const b = j * segs + ((i + 1) % segs);
      const c = a + segs;
      const d = b + segs;
      idx.push(a, c, b, b, c, d); // outward-facing: sections run toward -z, angle runs CCW
    }
  }
  for (const [j, flip] of [
    [0, false],
    [sections.length - 1, true],
  ] as const) {
    const s = sections[j];
    const centre = pos.length / 3;
    pos.push(0, s.y, s.z);
    for (let i = 0; i < segs; i++) {
      const a = j * segs + i;
      const b = j * segs + ((i + 1) % segs);
      if (flip) idx.push(centre, b, a);
      else idx.push(centre, a, b);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Inverted (downforce) cambered aerofoil, chord along -z from the leading edge, span along x. */
function wingElement(
  chord: number,
  span: number,
  thick = 0.11,
  camber = 0.06,
): THREE.BufferGeometry {
  const n = 18;
  const up: THREE.Vector2[] = [];
  const lo: THREE.Vector2[] = [];
  for (let i = 0; i <= n; i++) {
    const x = (1 - Math.cos((i / n) * Math.PI)) / 2;
    const yt =
      5 *
      thick *
      (0.2969 * Math.sqrt(x) - 0.126 * x - 0.3516 * x * x + 0.2843 * x ** 3 - 0.1036 * x ** 4);
    const yc = -camber * 4 * x * (1 - x); // camber downward: pressure side on top
    up.push(new THREE.Vector2(x * chord, (yc + yt) * chord));
    lo.push(new THREE.Vector2(x * chord, (yc - yt) * chord));
  }
  const shape = new THREE.Shape([...up, ...lo.reverse().slice(1, -1)]);
  const g = new THREE.ExtrudeGeometry(shape, {
    depth: span,
    bevelEnabled: false,
    curveSegments: 4,
  });
  g.translate(0, 0, -span / 2);
  g.rotateY(Math.PI / 2); // chord: x → -z (leading edge forward), span: z → x
  g.computeVertexNormals();
  return g;
}

const UP = new THREE.Vector3(0, 1, 0);
/** A round tube between two points. */
function rod(a: THREE.Vector3, b: THREE.Vector3, r: number, mat: THREE.Material): THREE.Mesh {
  const d = new THREE.Vector3().subVectors(b, a);
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, d.length(), 8), mat);
  m.position.copy(a).addScaledVector(d, 0.5);
  m.quaternion.setFromUnitVectors(UP, d.normalize());
  return m;
}

function numberTexture(text: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const g = c.getContext('2d')!;
  g.fillStyle = '#f2f2f0';
  g.beginPath();
  g.roundRect(6, 6, 244, 116, 18);
  g.fill();
  g.fillStyle = '#111';
  g.font = 'bold 92px "Arial Black", Arial, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, 128, 68);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

// ---------------------------------------------------------------------------------------------

const C_BLACK = new THREE.Color('#141416');
const C_WHITE = new THREE.Color('#cdcac4'); // vinyl white, kept under the bloom threshold
const C_RED = new THREE.Color('#d9284a');
const C_ORANGE = new THREE.Color('#f0643a');

/** Wrap livery by vertex: black underbody, white nose top, coral → red flanks toward the back. */
function paintLivery(
  g: THREE.BufferGeometry,
  centreY: (z: number) => number,
  whiteTop: boolean,
): void {
  const p = g.getAttribute('position');
  const n = g.getAttribute('normal');
  const col = new Float32Array(p.count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i);
    const z = p.getZ(i);
    const ny = n.getY(i);
    const cy = centreY(z);
    if (y < cy - 0.06 || ny < -0.45) c.copy(C_BLACK);
    else if (whiteTop && ny > 0.5 && z > 0.3) c.copy(C_WHITE);
    else {
      c.copy(C_RED).lerp(C_ORANGE, THREE.MathUtils.smoothstep(z, -0.7, 0.9));
      // a black sweep rising toward the nose along the lower flank
      if (y < cy + 0.02 - (z - 0.2) * 0.12 && z > 0.2) c.copy(C_BLACK);
    }
    c.toArray(col, i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
}

export function createHeroCar(): Part & { anchor: THREE.Vector3 } {
  const { x, z } = SITES.plaza.car;
  const root = new THREE.Group();
  root.name = 'hero-car';
  root.position.set(x, 0, z);
  root.rotation.y = -1.6; // front three-quarter toward the plaza camera

  // ---- Display plinth: a low turntable, satin rubber top, brushed metal edge, one dim LED line.
  const PLINTH = 0.12;
  const plinthMat = new THREE.MeshStandardMaterial({
    color: '#26282c',
    roughness: 0.75,
    metalness: 0.1,
  });
  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(2.7, 2.75, PLINTH, 96), plinthMat);
  plinth.position.y = PLINTH / 2;
  plinth.receiveShadow = true;
  root.add(plinth);
  const edgeMat = new THREE.MeshStandardMaterial({
    color: '#9aa0a8',
    roughness: 0.32,
    metalness: 1,
  });
  const edge = new THREE.Mesh(new THREE.TorusGeometry(2.72, 0.018, 8, 128), edgeMat);
  edge.rotation.x = Math.PI / 2;
  edge.position.y = PLINTH;
  root.add(edge);
  const led = new THREE.Mesh(
    new THREE.TorusGeometry(2.76, 0.006, 6, 128),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(1.1, 1.05, 1.0) }),
  );
  led.rotation.x = Math.PI / 2;
  led.position.y = 0.02;
  root.add(led);

  const car = new THREE.Group();
  car.position.y = PLINTH;
  root.add(car);

  // ---- Materials
  const wrap = new THREE.MeshPhysicalMaterial({
    color: '#ffffff',
    vertexColors: true,
    roughness: 0.5,
    metalness: 0,
    clearcoat: 0.3,
    clearcoatRoughness: 0.35,
  });
  const carbon = new THREE.MeshPhysicalMaterial({
    color: '#16171a',
    roughness: 0.42,
    metalness: 0.2,
    clearcoat: 0.7,
    clearcoatRoughness: 0.18,
  });
  const satinBlack = new THREE.MeshStandardMaterial({
    color: '#1b1c1f',
    roughness: 0.6,
    metalness: 0.3,
  });
  const steel = new THREE.MeshStandardMaterial({
    color: '#202124',
    roughness: 0.45,
    metalness: 0.8,
  });
  const rubber = new THREE.MeshStandardMaterial({
    color: '#141414',
    roughness: 0.88,
    metalness: 0,
  });
  const rimMat = new THREE.MeshStandardMaterial({
    color: '#2c2e33',
    roughness: 0.38,
    metalness: 0.85,
  });
  const orange = new THREE.MeshStandardMaterial({ color: C_ORANGE, roughness: 0.45 });
  const red = new THREE.MeshStandardMaterial({ color: C_RED, roughness: 0.45 });
  const gold = new THREE.MeshStandardMaterial({
    color: '#b8923e',
    roughness: 0.45,
    metalness: 0.9,
  });
  const seatMat = new THREE.MeshStandardMaterial({ color: '#0d0d0f', roughness: 0.85 });

  // ---- Monocoque
  const mono: Section[] = [
    { z: 1.52, hw: 0.05, hh: 0.045, y: 0.2, p: 2.2 },
    { z: 1.42, hw: 0.12, hh: 0.1, y: 0.22, p: 2.4 },
    { z: 1.22, hw: 0.18, hh: 0.15, y: 0.25 },
    { z: 0.95, hw: 0.23, hh: 0.19, y: 0.28 },
    { z: 0.6, hw: 0.27, hh: 0.22, y: 0.31 },
    { z: 0.3, hw: 0.3, hh: 0.24, y: 0.33, p: 3.4 },
    { z: -0.1, hw: 0.32, hh: 0.23, y: 0.32, p: 3.6 },
    { z: -0.55, hw: 0.3, hh: 0.22, y: 0.31, p: 3.6 },
    { z: -0.9, hw: 0.24, hh: 0.18, y: 0.28, p: 3.2 },
    { z: -1.08, hw: 0.16, hh: 0.12, y: 0.27, p: 2.6 },
  ];
  const centreY = (zz: number) => {
    for (let i = 0; i < mono.length - 1; i++) {
      const a = mono[i];
      const b = mono[i + 1];
      if (zz <= a.z && zz >= b.z) return THREE.MathUtils.lerp(a.y, b.y, (a.z - zz) / (a.z - b.z));
    }
    return 0.3;
  };
  const monoGeo = loft(mono);
  paintLivery(monoGeo, centreY, true);
  car.add(new THREE.Mesh(monoGeo, wrap));

  // Cockpit: opening, seat, headrest, steering wheel.
  const opening = new THREE.Mesh(new THREE.CircleGeometry(1, 40), seatMat);
  opening.scale.set(0.24, 0.44, 1);
  opening.rotation.x = -Math.PI / 2;
  opening.position.set(0, 0.566, 0.02);
  car.add(opening);
  const lip = new THREE.Mesh(new THREE.TorusGeometry(1, 0.022, 8, 48), carbon);
  lip.scale.set(0.25, 0.45, 1);
  lip.rotation.x = -Math.PI / 2;
  lip.position.set(0, 0.57, 0.02);
  car.add(lip);
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.42, 0.06), seatMat);
  seat.position.set(0, 0.66, -0.36);
  seat.rotation.x = -0.35;
  car.add(seat);
  const wheel = new THREE.Group();
  wheel.position.set(0, 0.68, 0.34);
  wheel.rotation.x = -0.5;
  wheel.add(new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.13, 0.03), satinBlack));
  wheel.add(new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.07, 0.035), seatMat));
  wheel.add(rod(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, -0.08, 0.16), 0.012, steel));
  car.add(wheel);

  // Sidepods (radiator / electronics), in the wrap, with a black intake face.
  for (const side of [-1, 1]) {
    const podGeo = loft(
      [
        { z: 0.2, hw: 0.1, hh: 0.13, y: 0.26, p: 4 },
        { z: 0.1, hw: 0.14, hh: 0.16, y: 0.27, p: 4 },
        { z: -0.45, hw: 0.14, hh: 0.16, y: 0.27, p: 4 },
        { z: -0.78, hw: 0.08, hh: 0.1, y: 0.22, p: 3 },
      ],
      24,
    );
    podGeo.translate(side * 0.42, 0, 0);
    paintLivery(podGeo, () => 0.27, false);
    car.add(new THREE.Mesh(podGeo, wrap));
    const intake = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.24), seatMat);
    intake.position.set(side * 0.42, 0.27, 0.202);
    car.add(intake);
    for (let k = 0; k < 6; k++) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.006, 0.02), steel);
      fin.position.set(side * 0.42, 0.17 + k * 0.04, 0.205);
      car.add(fin);
    }
    // side undertray: flat floor with a raised outer fence
    const floor = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.015, 1.15), carbon);
    floor.position.set(side * 0.5, 0.07, -0.15);
    car.add(floor);
    const fence = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.16, 1.0), carbon);
    fence.position.set(side * 0.645, 0.14, -0.18);
    car.add(fence);
  }

  // Accumulator / firewall block behind the seat.
  const acc = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.32, 0.36), satinBlack);
  acc.position.set(0, 0.62, -0.72);
  car.add(acc);

  // ---- Roll hoops
  const hoop = (pts: [number, number, number][], r: number) =>
    new THREE.Mesh(
      new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))),
        40,
        r,
        8,
      ),
      steel,
    );
  car.add(
    hoop(
      [
        [-0.29, 0.5, -0.5],
        [-0.27, 0.9, -0.52],
        [-0.17, 1.1, -0.54],
        [0, 1.14, -0.55],
        [0.17, 1.1, -0.54],
        [0.27, 0.9, -0.52],
        [0.29, 0.5, -0.5],
      ],
      0.018,
    ),
  );
  car.add(
    hoop(
      [
        [-0.27, 0.52, 0.36],
        [-0.18, 0.68, 0.37],
        [0, 0.74, 0.38],
        [0.18, 0.68, 0.37],
        [0.27, 0.52, 0.36],
      ],
      0.014,
    ),
  );
  for (const side of [-1, 1]) {
    car.add(
      rod(
        new THREE.Vector3(side * 0.2, 1.08, -0.55),
        new THREE.Vector3(side * 0.16, 0.56, -1.02),
        0.011,
        steel,
      ),
    );
  }
  const headrest = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.16, 0.08), seatMat);
  headrest.position.set(0, 0.98, -0.49);
  car.add(headrest);

  // ---- Wings
  const wingAt = (geo: THREE.BufferGeometry, y: number, zLE: number, aoa: number) => {
    const m = new THREE.Mesh(geo, carbon);
    m.position.set(0, y, zLE);
    m.rotation.x = aoa;
    car.add(m);
  };
  // Front: three elements, orange endplates.
  wingAt(wingElement(0.36, 1.42), 0.075, 1.6, 0.04);
  wingAt(wingElement(0.24, 1.3, 0.1, 0.05), 0.12, 1.37, 0.32);
  wingAt(wingElement(0.17, 1.3, 0.1, 0.05), 0.2, 1.22, 0.62);
  for (const side of [-1, 1]) {
    const plate = new THREE.Shape();
    plate.moveTo(0.06, 0);
    plate.lineTo(-0.52, 0);
    plate.lineTo(-0.52, 0.3);
    plate.lineTo(-0.26, 0.3);
    plate.quadraticCurveTo(0.02, 0.22, 0.06, 0.08);
    plate.lineTo(0.06, 0);
    const g = new THREE.ExtrudeGeometry(plate, { depth: 0.012, bevelEnabled: false });
    g.rotateY(-Math.PI / 2); // shape x → +z (forward), extrusion → -x
    const ep = new THREE.Mesh(g, orange);
    ep.position.set(side * 0.715 + 0.006, 0.04, 1.62 - 0.06);
    car.add(ep);
    // nose pylon down to the main plane
    car.add(
      rod(
        new THREE.Vector3(side * 0.09, 0.2, 1.38),
        new THREE.Vector3(side * 0.12, 0.08, 1.42),
        0.012,
        carbon,
      ),
    );
  }
  // Rear: four stacked elements, tall black endplates with a red lower panel.
  wingAt(wingElement(0.4, 1.02), 0.86, -1.06, 0.12);
  wingAt(wingElement(0.28, 0.98, 0.1, 0.05), 0.95, -1.3, 0.55);
  wingAt(wingElement(0.22, 0.98, 0.1, 0.05), 1.06, -1.38, 0.85);
  wingAt(wingElement(0.16, 0.98, 0.1, 0.05), 1.16, -1.43, 1.05);
  const numMat = new THREE.MeshStandardMaterial({
    map: numberTexture(RACE_NUMBER),
    roughness: 0.5,
    transparent: true,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
  for (const side of [-1, 1]) {
    const ep = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.62, 0.66), carbon);
    ep.position.set(side * 0.52, 0.98, -1.27);
    car.add(ep);
    const redPanel = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.2, 0.66), red);
    redPanel.position.set(side * 0.52, 0.76, -1.27);
    car.add(redPanel);
    const num = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.15), numMat);
    num.position.set(side * 0.529, 0.98, -1.25);
    num.rotation.y = (side * Math.PI) / 2;
    car.add(num);
    car.add(
      rod(
        new THREE.Vector3(side * 0.22, 0.86, -1.12),
        new THREE.Vector3(side * 0.12, 0.42, -0.98),
        0.014,
        carbon,
      ),
    );
  }
  const noseNum = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.14), numMat);
  noseNum.position.set(0, 0.497, 0.86);
  noseNum.rotation.set(-Math.PI / 2 + 0.13, 0, Math.PI / 2);
  car.add(noseNum);

  // ---- Wheels, uprights, wishbones, push rods, dampers
  const halfW = 0.105;
  const tyreProfile: THREE.Vector2[] = [new THREE.Vector2(0.13, -halfW + 0.01)];
  for (let i = 0; i <= 16; i++) {
    const a = -Math.PI / 2 + (i / 16) * Math.PI;
    tyreProfile.push(
      new THREE.Vector2(
        TYRE_R - 0.035 + Math.cos(a) * 0.035,
        Math.sin(a) * (halfW - 0.035) + Math.sign(Math.sin(a)) * 0.035 * Math.abs(Math.sin(a)),
      ),
    );
  }
  tyreProfile.push(new THREE.Vector2(0.13, halfW - 0.01));
  const tyreGeo = new THREE.LatheGeometry(tyreProfile, 48).rotateZ(Math.PI / 2);
  const tyreSide = new THREE.RingGeometry(0.13, TYRE_R - 0.02, 48);
  const rimGeo = new THREE.CylinderGeometry(0.13, 0.13, 0.18, 32, 1, true).rotateZ(Math.PI / 2);
  const faceGeo = new THREE.CircleGeometry(0.128, 32);
  const spokeGeo = new THREE.BoxGeometry(0.02, 0.2, 0.012);
  const hubGeo = new THREE.CylinderGeometry(0.035, 0.035, 0.04, 16).rotateZ(Math.PI / 2);

  const makeWheel = (side: number, zAxle: number, steer: number) => {
    const w = new THREE.Group();
    w.position.set(side * TRACK, TYRE_R, zAxle);
    w.rotation.y = steer;
    w.add(new THREE.Mesh(tyreGeo, rubber));
    for (const s of [-1, 1]) {
      const wall = new THREE.Mesh(tyreSide, rubber);
      wall.rotation.y = (s * Math.PI) / 2;
      wall.position.x = s * (halfW - 0.004);
      w.add(wall);
    }
    w.add(new THREE.Mesh(rimGeo, rimMat));
    const face = new THREE.Group();
    face.position.x = side * 0.07;
    face.rotation.y = (side * Math.PI) / 2;
    face.add(new THREE.Mesh(faceGeo, satinBlack));
    for (let k = 0; k < 3; k++) {
      const sp = new THREE.Mesh(spokeGeo, rimMat);
      sp.rotation.z = (k / 3) * Math.PI;
      sp.position.z = 0.008;
      face.add(sp);
    }
    w.add(face);
    const hub = new THREE.Mesh(hubGeo, rimMat);
    hub.position.x = side * 0.08;
    w.add(hub);
    car.add(w);

    // upright + wishbones to the chassis + push rod + toe link
    const ux = side * (TRACK - 0.1);
    const up = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.22, 0.07), satinBlack);
    up.position.set(ux, TYRE_R, zAxle);
    car.add(up);
    const chassisW = zAxle > 0 ? 0.24 : 0.2;
    const top = new THREE.Vector3(ux, TYRE_R + 0.1, zAxle);
    const bot = new THREE.Vector3(ux, TYRE_R - 0.1, zAxle);
    for (const [pt, y] of [
      [top, 0.42],
      [bot, 0.14],
    ] as const) {
      car.add(rod(pt, new THREE.Vector3(side * chassisW, y, zAxle + 0.16), 0.011, carbon));
      car.add(rod(pt, new THREE.Vector3(side * chassisW, y, zAxle - 0.16), 0.011, carbon));
    }
    car.add(
      rod(bot, new THREE.Vector3(side * 0.16, zAxle > 0 ? 0.55 : 0.5, zAxle + 0.02), 0.01, carbon),
    );
    car.add(
      rod(
        new THREE.Vector3(ux, TYRE_R, zAxle - 0.06),
        new THREE.Vector3(side * chassisW, 0.26, zAxle - 0.08),
        0.008,
        steel,
      ),
    );
  };
  makeWheel(-1, FRONT_AXLE, 0.14);
  makeWheel(1, FRONT_AXLE, 0.14);
  makeWheel(-1, REAR_AXLE, 0);
  makeWheel(1, REAR_AXLE, 0);
  // Front dampers lying across the top of the nose, gold springs.
  for (const side of [-1, 1]) {
    const a = new THREE.Vector3(side * 0.03, 0.555, 0.66);
    const b = new THREE.Vector3(side * 0.2, 0.55, 0.7);
    car.add(rod(a, b, 0.018, steel));
    car.add(rod(a.clone().lerp(b, 0.3), a.clone().lerp(b, 0.75), 0.026, gold));
  }

  // ---- Shadows: every solid part casts and receives.
  car.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || m.material === numMat) return;
    m.castShadow = true;
    m.receiveShadow = true;
  });

  // ---- Light: a warm key from above the camera side (casts the shadow), a cool rim behind.
  const key = new THREE.SpotLight('#fff0dc', 150, 16, 0.55, 0.7, 2);
  key.position.set(4.2, 7, 3.2); // camera side (the camera looks at the car's +x flank)
  key.target.position.set(0, 0.4, 0);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.bias = -0.0003;
  key.shadow.normalBias = 0.02;
  key.shadow.radius = 4;
  key.shadow.camera.near = 3;
  key.shadow.camera.far = 14;
  root.add(key, key.target);
  const rimLight = new THREE.SpotLight('#cfdcff', 110, 16, 0.6, 0.8, 2);
  rimLight.position.set(-4.5, 5, -3.5);
  rimLight.target.position.set(0, 0.5, 0);
  root.add(rimLight, rimLight.target);

  return {
    object: root,
    anchor: new THREE.Vector3(x, 0.9, z),
  };
}
