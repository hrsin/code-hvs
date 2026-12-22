import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { brushedMap, grainMap, smudgeMap, weaveMap, woodMap } from './detail';
import { ROOM } from '../layout';
import { MONO_FONT } from './hologram';
import type { Part } from '../types';

// The contact landmark: a small studio cut into the deck tower, 138 m up. Three walls are dark
// concrete and walnut; the fourth (south) is floor-to-ceiling glass looking down the avenue at the
// moons. The camera flies in through that glass and turns round behind the chair.
// On the desk: keyboard, mouse, one wide curved screen and a vertical screen either side, all
// live canvases redrawn at 8 fps while the camera is close.

export const DESK = {
  x: (ROOM.x0 + ROOM.x1) / 2 + 0.0, // centred on the middle glass pane
  y: ROOM.y,
  z: ROOM.z0 + 2.4,
};
/** x of the two glass mullions (three panes). The camera enters through the west pane. */
export const MULLIONS = [
  ROOM.x0 + (ROOM.x1 - ROOM.x0) / 3,
  ROOM.x0 + (2 * (ROOM.x1 - ROOM.x0)) / 3,
];

function screenCanvas(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return { c, g: c.getContext('2d')!, w, h };
}

/** A plane bent around a vertical axis in front of it (radius r), for the curved monitor. */
function curvedPlane(w: number, h: number, r: number, segs = 32): THREE.BufferGeometry {
  const g = new THREE.PlaneGeometry(w, h, segs, 1);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const a = p.getX(i) / r;
    p.setX(i, Math.sin(a) * r);
    p.setZ(i, (1 - Math.cos(a)) * r);
  }
  g.computeVertexNormals();
  return g;
}

function roundedRect(w: number, h: number, r: number): THREE.Shape {
  const s = new THREE.Shape();
  const x = -w / 2;
  const y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

/** A rounded-corner slab, w (x) × h (y) × d (z), centred, with softened edges. */
function slab(w: number, h: number, d: number, r: number): THREE.BufferGeometry {
  const b = Math.min(0.008, h / 4);
  const g = new THREE.ExtrudeGeometry(
    roundedRect(w - 2 * b, d - 2 * b, Math.min(r, (Math.min(w, d) - 2 * b) / 2 - 1e-4)),
    {
      depth: Math.max(h - 2 * b, 1e-4),
      bevelEnabled: true,
      bevelThickness: b,
      bevelSize: b,
      bevelSegments: 2,
      curveSegments: 6,
    },
  );
  g.rotateX(-Math.PI / 2); // shape y → -z, extrusion → +y
  g.translate(0, -(h - 2 * b) / 2, 0);
  return g;
}

/** A box bent around a vertical axis so its face is concave toward -z (a chair back). */
function bentBox(w: number, h: number, d: number, k: number): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(w, h, d, 16, 6, 1);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) - k * p.getX(i) * p.getX(i));
  g.computeVertexNormals();
  return g;
}

/** Merge every static, opaque, non-instanced mesh under root into one mesh per material. */
function mergeStatic(root: THREE.Object3D): void {
  root.updateMatrixWorld(true);
  const inv = root.matrixWorld.clone().invert();
  const byMat = new Map<THREE.Material, { geos: THREE.BufferGeometry[]; cast: boolean }>();
  const drop: THREE.Mesh[] = [];
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || (m as THREE.InstancedMesh).isInstancedMesh || Array.isArray(m.material))
      return;
    const mat = m.material as THREE.Material;
    if (mat.transparent || m.renderOrder !== 0) return;
    const g0 = m.geometry;
    if (!g0.getAttribute('uv') || !g0.getAttribute('normal')) return;
    const g = (g0.index ? g0.toNonIndexed() : g0.clone()).applyMatrix4(
      inv.clone().multiply(m.matrixWorld),
    );
    for (const k of Object.keys(g.attributes))
      if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    g.morphAttributes = {};
    g.clearGroups();
    const e = byMat.get(mat) ?? { geos: [], cast: false };
    e.geos.push(g);
    e.cast ||= m.castShadow;
    byMat.set(mat, e);
    drop.push(m);
  });
  for (const m of drop) m.parent?.remove(m);
  for (const [mat, { geos, cast }] of byMat) {
    const merged = mergeGeometries(geos);
    if (!merged) continue;
    const mesh = new THREE.Mesh(merged, mat);
    mesh.castShadow = cast;
    mesh.receiveShadow = true;
    root.add(mesh);
  }
}

export function createDeck(): Part & {
  anchor: THREE.Vector3;
  probe: THREE.Vector3;
  setEnvironment(tex: THREE.Texture): void;
  /** The sofa along the back wall, under the sign, facing the desk and the view. */
  addSofa(sofa: THREE.Group): void;
  setHover(v: number): void;
} {
  const root = new THREE.Group();
  root.name = 'deck';
  const { x0, x1, z0, z1, y, h } = ROOM;
  const cx = (x0 + x1) / 2;
  const cz = (z0 + z1) / 2;
  const W = x1 - x0;
  const D = z1 - z0;

  // ---------- Materials ----------
  const wall = new THREE.MeshStandardMaterial({
    color: '#1a191e',
    roughness: 0.85,
    envMapIntensity: 0.25,
  });
  const walnut = new THREE.MeshStandardMaterial({
    color: '#3b2619',
    roughness: 0.55,
    envMapIntensity: 0.35,
  });
  const floorMat = new THREE.MeshStandardMaterial({
    color: '#131216',
    roughness: 0.3,
    metalness: 0.15,
    envMapIntensity: 0.8,
  });
  const ceil = new THREE.MeshStandardMaterial({
    color: '#0e0e12',
    roughness: 0.9,
    envMapIntensity: 0.2,
  });
  const frame = new THREE.MeshStandardMaterial({
    color: '#0b0b0e',
    metalness: 0.8,
    roughness: 0.38,
  });
  const graphite = new THREE.MeshStandardMaterial({
    color: '#1b1c22',
    metalness: 0.5,
    roughness: 0.45,
  });
  const ivory = new THREE.MeshPhysicalMaterial({
    color: '#cfc8b8',
    roughness: 0.38,
    clearcoat: 0.6,
    clearcoatRoughness: 0.2,
    sheen: 0.2,
  });
  const ivoryDark = new THREE.MeshPhysicalMaterial({
    color: '#c6beac',
    roughness: 0.45,
    clearcoat: 0.4,
  });
  const iron = new THREE.MeshStandardMaterial({ color: '#1b1c21', metalness: 0.9, roughness: 0.5 });
  // Surface detail: fingerprints and wipe marks on gloss, grain in the walnut, a fine moulded
  // texture on the ivory plastic, brushed metal.
  floorMat.roughnessMap = smudgeMap(3);
  floorMat.roughness = 0.42;
  walnut.map = woodMap(1);
  walnut.bumpMap = woodMap(1);
  walnut.bumpScale = 0.4;
  wall.bumpMap = grainMap(6);
  wall.bumpScale = 1.5;
  for (const m of [ivory, ivoryDark]) {
    m.roughnessMap = smudgeMap(2);
    m.bumpMap = grainMap(4);
    m.bumpScale = 0.25;
    m.clearcoatRoughnessMap = smudgeMap(2);
  }
  for (const m of [graphite, iron, frame]) {
    m.bumpMap = brushedMap(3);
    m.bumpScale = 0.3;
    m.roughnessMap = smudgeMap(2);
  }
  const emissive = (r: number, g: number, b: number) =>
    new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, b), toneMapped: false });

  const add = (
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    px: number,
    py: number,
    pz: number,
    parent: THREE.Object3D = root,
  ) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(px, py, pz);
    parent.add(m);
    return m;
  };
  const box = (sx: number, sy: number, sz: number) => new THREE.BoxGeometry(sx, sy, sz);

  // ---------- Shell: floor, ceiling, three walls ----------
  const T = 0.15;
  add(box(W, 0.12, D), floorMat, cx, y - 0.04, cz);
  add(box(W, 0.12, D), ceil, cx, y + h + 0.04, cz);
  add(box(T, h, D), wall, x0 + T / 2, y + h / 2, cz);
  add(box(T, h, D), wall, x1 - T / 2, y + h / 2, cz);
  add(box(W, h, T), wall, cx, y + h / 2, z1 - T / 2);

  // Back wall: walnut slats over the concrete, a magenta wash along the floor.
  const slatGeo = box(0.07, h - 0.3, 0.05);
  const slats = new THREE.InstancedMesh(slatGeo, walnut, Math.floor((W - 0.6) / 0.17));
  const o = new THREE.Object3D();
  for (let i = 0; i < slats.count; i++) {
    o.position.set(x0 + 0.3 + i * 0.17, y + h / 2 + 0.05, z1 - T - 0.03);
    o.updateMatrix();
    slats.setMatrixAt(i, o.matrix);
  }
  slats.computeBoundingSphere();
  root.add(slats);
  add(box(W - 0.4, 0.03, 0.03), emissive(1.1, 0.12, 0.8), cx, y + 0.06, z1 - T - 0.08);

  // Neon sign on the back wall (seen as the camera comes in).
  {
    const s = screenCanvas(1024, 256);
    s.g.clearRect(0, 0, 1024, 256);
    s.g.font = `700 150px ${MONO_FONT}`;
    s.g.textAlign = 'center';
    s.g.textBaseline = 'middle';
    s.g.shadowColor = '#ff2bd6';
    s.g.shadowBlur = 28;
    s.g.fillStyle = '#ffd0f4';
    s.g.fillText('ONLINE', 512, 132);
    const tex = new THREE.CanvasTexture(s.c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const sign = add(
      new THREE.PlaneGeometry(2.2, 0.55),
      new THREE.MeshBasicMaterial({
        map: tex,
        color: new THREE.Color(1.8, 1.4, 1.8),
        transparent: true,
        depthWrite: false,
        toneMapped: false,
        blending: THREE.AdditiveBlending,
      }),
      cx + 1.2,
      y + 2.55,
      z1 - T - 0.09,
    );
    sign.rotation.y = Math.PI;
  }

  // Ceiling: two warm LED coves.
  for (const zz of [z0 + 0.6, z1 - 1.2])
    add(box(W - 0.6, 0.04, 0.06), emissive(0.75, 0.6, 0.45), cx, y + h - 0.04, zz);

  // ---------- Glass front ----------
  // Outer frame around the opening, two mullions, a sill rail, the glass itself and rain on it.
  add(box(W + 0.5, 0.3, 0.35), frame, cx, y + h + 0.05, z0 - 0.05);
  add(box(W + 0.5, 0.25, 0.35), frame, cx, y - 0.05, z0 - 0.05);
  add(box(0.3, h, 0.35), frame, x0 - 0.05, y + h / 2, z0 - 0.05);
  add(box(0.3, h, 0.35), frame, x1 + 0.05, y + h / 2, z0 - 0.05);
  // A lit line round the window, on the outside: the one the camera is coming for.
  const line = emissive(0.5, 2.2, 2.6);
  for (const yy of [y - 0.12, y + h + 0.14]) add(box(W + 0.5, 0.05, 0.03), line, cx, yy, z0 - 0.24);
  for (const xx of [x0 - 0.14, x1 + 0.14])
    add(box(0.05, h + 0.3, 0.03), line, xx, y + h / 2, z0 - 0.24);
  for (const mx of MULLIONS) add(box(0.07, h, 0.14), frame, mx, y + h / 2, z0);
  add(box(W, 0.05, 0.22), frame, cx, y + 0.42, z0 + 0.06);
  const glass = new THREE.MeshStandardMaterial({
    color: '#a8c4d8',
    metalness: 0.9,
    roughness: 0.06,
    transparent: true,
    opacity: 0.07,
    envMapIntensity: 1.3,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  add(new THREE.PlaneGeometry(W, h), glass, cx, y + h / 2, z0);
  let dropsMesh: THREE.Mesh;
  {
    // Raindrops and a few runs on the glass: tiny highlights that catch the city light.
    const s = screenCanvas(1024, 512);
    let seed = 7;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 700; i++) {
      const r = 0.5 + rnd() * rnd() * 1.6;
      s.g.fillStyle = `rgba(255,255,255,${0.06 + rnd() * 0.22})`;
      s.g.beginPath();
      s.g.ellipse(rnd() * 1024, rnd() * 512, r, r * 1.25, 0, 0, Math.PI * 2);
      s.g.fill();
    }
    s.g.strokeStyle = 'rgba(255,255,255,0.16)';
    for (let i = 0; i < 26; i++) {
      const px = rnd() * 1024;
      const py = rnd() * 300;
      s.g.lineWidth = 1 + rnd() * 1.5;
      s.g.beginPath();
      s.g.moveTo(px, py);
      s.g.bezierCurveTo(px + 6, py + 60, px - 6, py + 120, px + 3, py + 120 + rnd() * 200);
      s.g.stroke();
    }
    const tex = new THREE.CanvasTexture(s.c);
    const drops = (dropsMesh = add(
      new THREE.PlaneGeometry(W, h),
      new THREE.MeshBasicMaterial({
        map: tex,
        color: new THREE.Color(0.3, 0.33, 0.42),
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      }),
      cx,
      y + h / 2,
      z0 + 0.01,
    ));
    drops.renderOrder = 2;
  }
  const dropsMat = dropsMesh.material as THREE.MeshBasicMaterial | undefined;
  const dropsNight = new THREE.Color(0.3, 0.33, 0.42);

  // ---------- Furnishing ----------

  // Shelf on the west wall: walnut boards, a few objects, one glowing cube.
  {
    const sx = x0 + T + 0.2;
    const sz0 = z0 + 1.0;
    const sz1 = z0 + 3.6;
    const len = sz1 - sz0;
    add(box(0.04, 2.2, len), walnut, sx - 0.17, y + 1.1, (sz0 + sz1) / 2);
    for (const yy of [0.35, 0.9, 1.45, 2.0])
      add(box(0.36, 0.035, len), walnut, sx, y + yy, (sz0 + sz1) / 2);
    let seed = 3;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (const yy of [0.35, 0.9, 1.45, 2.0]) {
      let zz = sz0 + 0.1;
      while (zz < sz1 - 0.3) {
        const bw = 0.04 + rnd() * 0.05;
        const bh = 0.18 + rnd() * 0.12;
        const mat = rnd() < 0.5 ? graphite : rnd() < 0.5 ? walnut : ivoryDark;
        if (rnd() < 0.18) {
          zz += 0.25;
          continue;
        }
        add(box(0.24, bh, bw), mat, sx, y + yy + 0.02 + bh / 2, zz);
        zz += bw + 0.01;
      }
    }
    add(box(0.14, 0.14, 0.14), emissive(0.2, 1.6, 2.0), sx, y + 1.45 + 0.09, sz1 - 0.35);
  }

  // Floor lamp in the east corner by the glass.
  {
    const lx = x1 - 0.7;
    const lz = z0 + 0.8;
    add(new THREE.CylinderGeometry(0.16, 0.18, 0.03, 24), iron, lx, y + 0.015, lz);
    add(new THREE.CylinderGeometry(0.012, 0.012, 1.55, 8), iron, lx, y + 0.8, lz);
    add(
      new THREE.CylinderGeometry(0.16, 0.24, 0.3, 24, 1, true),
      new THREE.MeshStandardMaterial({
        color: '#d8c7a8',
        roughness: 0.8,
        side: THREE.DoubleSide,
        emissive: '#ffb070',
        emissiveIntensity: 0.9,
      }),
      lx,
      y + 1.62,
      lz,
    );
    const lamp = new THREE.PointLight('#ffad66', 4, 6, 2);
    lamp.position.set(lx, y + 1.5, lz);
    root.add(lamp);
  }

  // A plant in the west corner by the glass.
  {
    const px = x0 + 0.7;
    const pz = z0 + 0.6;
    add(new THREE.CylinderGeometry(0.2, 0.16, 0.45, 20), graphite, px, y + 0.225, pz);
    const leaf = new THREE.MeshStandardMaterial({
      color: '#1f3a2a',
      roughness: 0.7,
      side: THREE.DoubleSide,
    });
    const leafGeo = new THREE.SphereGeometry(1, 10, 6);
    for (let i = 0; i < 11; i++) {
      const a = (i / 11) * Math.PI * 2;
      const l = add(
        leafGeo,
        leaf,
        px + Math.cos(a) * 0.14,
        y + 0.75 + (i % 3) * 0.18,
        pz + Math.sin(a) * 0.14,
      );
      l.scale.set(0.05, 0.32, 0.012);
      l.rotation.set(Math.sin(a) * 0.6, a, Math.cos(a) * 0.6);
    }
  }

  // ---------- Workstation (faces the glass, -Z) ----------
  // After a white sculpted battlestation: a raised rear deck for the screens, a wraparound front
  // arch over a recessed keyboard tray, faceted wing legs with dark triangular insets, a cup
  // holder, headphones and a ring sculpture; floor speakers either side; and a pale platform
  // with a glowing rounded edge. Ivory with cyan light, to sit in the dark room.
  const ws = new THREE.Group();
  ws.position.set(DESK.x, y, DESK.z);
  root.add(ws);
  const TOP = 0.815; // rear deck surface
  const TRAY = 0.758; // keyboard mat surface
  const fabric = new THREE.MeshStandardMaterial({
    color: '#2a2c33',
    roughness: 0.92,
    envMapIntensity: 0.2,
    bumpMap: weaveMap(8),
    bumpScale: 0.8,
  });
  const mat = new THREE.MeshStandardMaterial({
    color: '#0e0f13',
    roughness: 0.95,
    envMapIntensity: 0.1,
  });
  const chrome = new THREE.MeshStandardMaterial({
    color: '#c9ccd2',
    metalness: 1,
    roughness: 0.22,
  });

  // Platform with a glowing rounded edge (it brightens on hover).
  add(
    slab(3.8, 0.05, 3.2, 0.36),
    new THREE.MeshStandardMaterial({ color: '#3c3a42', roughness: 0.55, envMapIntensity: 0.3 }),
    0,
    0.025,
    0.3,
    ws,
  );
  const edgeShape = roundedRect(3.86, 3.26, 0.39);
  edgeShape.holes.push(roundedRect(3.78, 3.18, 0.35));
  const edgeMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0.9, 1.9, 2.1),
    toneMapped: false,
    transparent: true,
    opacity: 0.5,
  });
  const edge = add(new THREE.ShapeGeometry(edgeShape, 8), edgeMat, 0, 0.053, 0.3, ws);
  edge.rotation.x = -Math.PI / 2;

  // Rear deck, front arch with a dark seam, keyboard tray and mat.
  add(slab(2.05, 0.05, 0.6, 0.07), ivory, 0, TOP - 0.025, -0.27, ws);
  add(box(1.9, 0.012, 0.012), graphite, 0, TOP - 0.06, 0.035, ws);
  const arch = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-1.02, 0.775, 0.2),
    new THREE.Vector3(-0.55, 0.79, 0.4),
    new THREE.Vector3(0, 0.795, 0.44),
    new THREE.Vector3(0.55, 0.79, 0.4),
    new THREE.Vector3(1.02, 0.775, 0.2),
  ]);
  add(new THREE.TubeGeometry(arch, 48, 0.032, 10), ivory, 0, 0, 0, ws);
  add(new THREE.TubeGeometry(arch, 48, 0.012, 6), graphite, 0, -0.038, -0.012, ws);
  add(slab(1.02, 0.04, 0.4, 0.05), ivory, 0, TRAY - 0.025, 0.2, ws);
  add(slab(0.92, 0.008, 0.32, 0.035), mat, 0, TRAY - 0.002, 0.2, ws);
  add(box(0.62, 0.05, 0.02), graphite, 0, 0.62, 0.36, ws); // speaker grille under the tray
  add(box(0.6, 0.008, 0.008), emissive(0.15, 0.9, 1.1), 0, 0.585, 0.33, ws); // cyan under-glow

  // Wing legs: faceted side panels flaring outward toward the front, two dark inset triangles each.
  const wingShape = new THREE.Shape();
  for (const [u, v] of [
    [-0.56, 0],
    [0.44, 0],
    [0.58, 0.3],
    [0.4, 0.79],
    [-0.5, 0.79],
    [-0.63, 0.4],
  ] as const) {
    if (u === -0.56) wingShape.moveTo(u, v);
    else wingShape.lineTo(u, v);
  }
  const tri1: [number, number][] = [
    [-0.3, 0.14],
    [0.26, 0.14],
    [-0.02, 0.55],
  ];
  const tri2: [number, number][] = [
    [-0.44, 0.7],
    [-0.1, 0.7],
    [-0.27, 0.5],
  ];
  for (const tri of [tri1, tri2]) {
    const h = new THREE.Path();
    h.moveTo(...tri[0]);
    h.lineTo(...tri[1]);
    h.lineTo(...tri[2]);
    wingShape.holes.push(h);
  }
  const wingGeo = new THREE.ExtrudeGeometry(wingShape, {
    depth: 0.07,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.012,
    bevelSegments: 2,
  });
  wingGeo.rotateY(-Math.PI / 2); // shape u → +z (forward), extrusion → -x
  wingGeo.translate(0.035, 0, 0);
  const insetGeo = (tri: [number, number][]) => {
    const t = new THREE.Shape();
    t.moveTo(...tri[0]);
    t.lineTo(...tri[1]);
    t.lineTo(...tri[2]);
    const g = new THREE.ExtrudeGeometry(t, { depth: 0.03, bevelEnabled: false });
    g.rotateY(-Math.PI / 2);
    g.translate(0.015, 0, 0);
    return g;
  };
  for (const side of [-1, 1]) {
    const wing = new THREE.Group();
    wing.position.set(side * 1.03, 0, 0);
    wing.rotation.y = side * 0.28;
    ws.add(wing);
    add(wingGeo, ivory, 0, 0, 0, wing);
    add(insetGeo(tri1), graphite, 0, 0, 0, wing);
    add(insetGeo(tri2), graphite, 0, 0, 0, wing);
    add(box(0.075, 0.012, 0.6), graphite, 0, 0.74, -0.05, wing); // dark seam along the top
  }

  // Cup holder off the left wing, two mugs of coffee.
  add(slab(0.3, 0.02, 0.15, 0.07), ivory, -0.84, 0.6, 0.47, ws);
  for (const dx of [-0.07, 0.07]) {
    add(
      new THREE.CylinderGeometry(0.036, 0.032, 0.075, 20),
      ivoryDark,
      -0.84 + dx,
      0.648,
      0.47,
      ws,
    );
    add(
      new THREE.CylinderGeometry(0.03, 0.03, 0.002, 16),
      new THREE.MeshStandardMaterial({ color: '#1a0f08', roughness: 0.2 }),
      -0.84 + dx,
      0.684,
      0.47,
      ws,
    );
  }

  // Headphones resting on the deck, and a ring sculpture in the corner.
  {
    const band = add(
      new THREE.TorusGeometry(0.075, 0.011, 8, 28, Math.PI),
      ivory,
      0.74,
      TOP + 0.04,
      -0.06,
      ws,
    );
    band.rotation.set(-Math.PI / 2 + 0.25, 0, 0.6);
    for (const k of [-1, 1]) {
      const cup = add(
        new THREE.CylinderGeometry(0.04, 0.04, 0.03, 20),
        ivoryDark,
        0.74 + Math.cos(0.6) * 0.075 * k,
        TOP + 0.02,
        -0.06 + Math.sin(0.6) * 0.075 * k,
        ws,
      );
      cup.rotation.z = 0.2 * k;
    }
    add(new THREE.CylinderGeometry(0.05, 0.06, 0.02, 20), ivoryDark, 0.86, TOP + 0.01, -0.45, ws);
    const ring = add(
      new THREE.TorusGeometry(0.11, 0.004, 8, 48),
      chrome,
      0.86,
      TOP + 0.14,
      -0.45,
      ws,
    );
    ring.rotation.y = 0.5;
    add(box(0.012, 0.07, 0.012), chrome, 0.86, TOP + 0.13, -0.45, ws);
    // a small phone dock beside the keyboard
    const dock = add(slab(0.11, 0.012, 0.075, 0.012), ivory, -0.33, TRAY + 0.03, 0.17, ws);
    dock.rotation.x = 0.6;
    const dockScreen = add(
      new THREE.PlaneGeometry(0.09, 0.055),
      emissive(0.15, 0.5, 0.6),
      -0.33,
      TRAY + 0.037,
      0.165,
      ws,
    );
    dockScreen.rotation.x = -Math.PI / 2 + 0.6;
  }

  // Screens: one wide curved centre display and a vertical display either side.
  const screens = [screenCanvas(1024, 304), screenCanvas(300, 530), screenCanvas(300, 530)];
  const textures = screens.map(({ c }) => {
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  });
  const screenMat = (i: number) =>
    new THREE.MeshBasicMaterial({
      map: textures[i],
      color: new THREE.Color(0.95, 0.95, 0.95),
      toneMapped: false,
    });

  // Centre: the wide curved display in a thick ivory bezel.
  const CW = 1.15;
  const CH = 0.34;
  const CR = 1.3;
  const centre = new THREE.Group();
  centre.position.set(0, TOP + 0.3, -0.32);
  ws.add(centre);
  const bezel = ivory.clone();
  bezel.side = THREE.DoubleSide;
  const cb = new THREE.Mesh(curvedPlane(CW + 0.1, CH + 0.1, CR), bezel);
  cb.position.z = -0.01;
  centre.add(cb);
  const cbBack = new THREE.Mesh(curvedPlane(CW + 0.06, CH + 0.06, CR), bezel);
  cbBack.position.z = -0.05;
  centre.add(cbBack);
  const cScreen = new THREE.Mesh(curvedPlane(CW, CH, CR), screenMat(0));
  cScreen.position.z = 0.002;
  centre.add(cScreen);
  add(slab(0.07, 0.3, 0.05, 0.02), ivory, 0, TOP + 0.13, -0.37, ws);
  add(slab(0.36, 0.014, 0.22, 0.05), ivory, 0, TOP + 0.007, -0.34, ws);

  // Sides: vertical displays in rounded ivory frames with side vents.
  const frameShape = roundedRect(0.44, 0.7, 0.06);
  frameShape.holes.push(roundedRect(0.35, 0.61, 0.025));
  const frameGeo = new THREE.ExtrudeGeometry(frameShape, {
    depth: 0.035,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.008,
    bevelSegments: 2,
  });
  for (const side of [-1, 1]) {
    const m = new THREE.Group();
    m.position.set(side * 0.86, TOP + 0.42, -0.2);
    m.rotation.y = -side * 0.5;
    ws.add(m);
    add(frameGeo, ivory, 0, 0, -0.03, m);
    add(slab(0.42, 0.68, 0.03, 0.05), ivory, 0, 0, -0.045, m).rotation.x = Math.PI / 2;
    add(new THREE.PlaneGeometry(0.35, 0.61), screenMat(side < 0 ? 1 : 2), 0, 0, 0.0, m);
    for (let k = 0; k < 6; k++)
      add(box(0.004, 0.012, 0.006), graphite, side * 0.2, -0.06 + k * 0.025, 0.01, m);
    add(slab(0.05, 0.14, 0.04, 0.015), ivory, 0, -0.41, -0.05, m);
    add(slab(0.2, 0.014, 0.16, 0.05), ivory, 0, -0.415, -0.04, m);
  }

  // Keyboard on the mat with a faint cyan backlight, mouse beside it.
  {
    const k = screenCanvas(512, 160);
    k.g.fillStyle = '#121318';
    k.g.fillRect(0, 0, 512, 160);
    const rows = [14, 14, 13, 12, 9];
    rows.forEach((n, r) => {
      const kw = 512 / 15;
      for (let i = 0; i < n; i++) {
        const wide = r === 4 && i === 4 ? 5 : 1;
        k.g.fillStyle = 'rgba(95,232,255,0.22)';
        k.g.fillRect(8 + i * kw + (15 - n) * kw * 0.5 - 1, 8 + r * 30 - 1, kw * wide - 4, 26);
        k.g.fillStyle = '#23252d';
        k.g.fillRect(8 + i * kw + (15 - n) * kw * 0.5, 8 + r * 30, kw * wide - 6, 24);
        if (wide > 1) i += wide - 1;
      }
    });
    const kt = new THREE.CanvasTexture(k.c);
    kt.colorSpace = THREE.SRGBColorSpace;
    add(slab(0.45, 0.018, 0.145, 0.012), graphite, 0, TRAY + 0.009, 0.22, ws);
    const keys = add(
      new THREE.PlaneGeometry(0.44, 0.137),
      new THREE.MeshBasicMaterial({
        map: kt,
        color: new THREE.Color(1.3, 1.3, 1.3),
        toneMapped: false,
      }),
      0,
      TRAY + 0.0185,
      0.22,
      ws,
    );
    keys.rotation.x = -Math.PI / 2;
    const mouse = add(new THREE.SphereGeometry(1, 20, 12), ivory, 0.33, TRAY + 0.012, 0.22, ws);
    mouse.scale.set(0.032, 0.017, 0.055);
    add(box(0.004, 0.004, 0.035), emissive(0.3, 1.8, 2.2), 0.33, TRAY + 0.029, 0.2, ws);
  }

  // Floor speakers: tall curved ivory towers, angled at the chair.
  for (const side of [-1, 1]) {
    const sp = new THREE.Group();
    sp.position.set(side * 1.66, 0.05, -0.3);
    sp.rotation.y = -side * 0.4;
    ws.add(sp);
    add(slab(0.3, 0.03, 0.36, 0.08), ivory, 0, 0.015, 0.02, sp);
    const strut = add(slab(0.12, 0.3, 0.05, 0.02), ivory, 0, 0.17, 0.1, sp);
    strut.rotation.x = -0.5;
    const body = new THREE.Group();
    body.position.set(0, 0.62, 0.0);
    body.rotation.x = -0.14;
    sp.add(body);
    add(slab(0.17, 0.78, 0.13, 0.05), ivory, 0, 0, 0, body);
    add(box(0.11, 0.26, 0.01), graphite, 0, 0.2, 0.066, body);
    const woofer = add(
      new THREE.TorusGeometry(0.045, 0.008, 8, 28),
      ivoryDark,
      0,
      -0.08,
      0.068,
      body,
    );
    woofer.rotation.z = 0;
    add(new THREE.CircleGeometry(0.04, 24), graphite, 0, -0.08, 0.066, body);
  }

  // ---------- Chair: ivory shell back with a dark cushion, armrests, five-star base on casters ----------
  const chair = new THREE.Group();
  // pushed back to the left, as if someone just stood up: the screens stay in view
  chair.position.set(-1.05, 0.05, 1.05);
  chair.rotation.y = 0.75;
  ws.add(chair);
  add(new THREE.CylinderGeometry(0.055, 0.065, 0.06, 20), ivory, 0, 0.09, 0, chair);
  add(new THREE.CylinderGeometry(0.024, 0.024, 0.3, 14), chrome, 0, 0.27, 0, chair);
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * Math.PI * 2;
    const arm = new THREE.Group();
    arm.rotation.y = a;
    chair.add(arm);
    const spoke = add(slab(0.3, 0.035, 0.055, 0.02), ivory, 0.17, 0.075, 0, arm);
    spoke.rotation.z = -0.12;
    add(box(0.03, 0.04, 0.03), ivory, 0.31, 0.055, 0, arm);
    const wheel = add(
      new THREE.CylinderGeometry(0.03, 0.03, 0.028, 16),
      new THREE.MeshStandardMaterial({ color: '#16171b', roughness: 0.5 }),
      0.31,
      0.03,
      0,
      arm,
    );
    wheel.rotation.x = Math.PI / 2;
  }
  add(slab(0.52, 0.06, 0.5, 0.09), ivory, 0, 0.44, 0, chair);
  add(slab(0.45, 0.05, 0.43, 0.08), fabric, 0, 0.49, -0.01, chair);
  for (const sx of [-1, 1]) {
    add(slab(0.045, 0.2, 0.06, 0.015), ivory, sx * 0.28, 0.56, 0.06, chair);
    add(slab(0.075, 0.035, 0.27, 0.03), ivory, sx * 0.28, 0.675, 0.02, chair);
  }
  add(slab(0.08, 0.34, 0.045, 0.02), ivory, 0, 0.62, 0.26, chair); // spine
  const back = new THREE.Group();
  back.position.set(0, 0.95, 0.27);
  back.rotation.x = 0.12;
  chair.add(back);
  add(bentBox(0.5, 0.64, 0.04, 0.6), ivory, 0, 0, 0, back);
  add(bentBox(0.36, 0.46, 0.025, 0.6), fabric, 0, -0.02, -0.03, back);
  for (const sx of [-1, 1]) {
    add(slab(0.11, 0.08, 0.05, 0.03), ivory, sx * 0.19, 0.3, -0.005, back);
    const dot = add(
      new THREE.CylinderGeometry(0.014, 0.014, 0.01, 14),
      graphite,
      sx * 0.19,
      0.3,
      -0.032,
      back,
    );
    dot.rotation.x = Math.PI / 2;
  }

  // ---------- Light ----------
  // A ceiling downlight over the desk casts the room's soft shadows (rendered once: nothing in
  // here moves). The point light stays as gentle fill so the shadows are never black.
  const spot = new THREE.SpotLight('#ffe0bd', 30, 9, 0.95, 0.85, 2);
  spot.position.set(DESK.x + 0.4, y + h - 0.15, DESK.z + 1.4);
  spot.target.position.set(DESK.x, y, DESK.z + 0.3);
  spot.castShadow = true;
  spot.shadow.mapSize.set(1024, 1024);
  spot.shadow.radius = 6;
  spot.shadow.blurSamples = 16;
  spot.shadow.bias = -0.0004;
  spot.shadow.normalBias = 0.02;
  spot.shadow.camera.near = 0.3;
  spot.shadow.camera.far = 6;
  root.add(spot, spot.target);
  const warm = new THREE.PointLight('#ffd6a8', 2.6, 9, 2);
  warm.position.set(cx + 0.5, y + h - 0.4, cz + 0.5);
  root.add(warm);
  const neon = new THREE.PointLight('#ff2bd6', 2.5, 5, 2);
  neon.position.set(cx + 1.2, y + 2.4, z1 - 0.6);
  root.add(neon);

  // Day: soft skylight through the glass front (dark at night).
  const skylight = new THREE.PointLight('#dbe9ff', 0, 12, 1.4);
  skylight.position.set(cx, y + 2.3, z0 + 0.7);
  root.add(skylight);

  // ---------- Live screen content ----------
  const log: string[] = [];
  const build: string[] = [];
  let hover = 0;
  let acc = 0;
  let frameN = 0;
  const BUILD_LINES = [
    'cargo build --release',
    '   Compiling can-core v0.9.2',
    '   Compiling bms-fw v2.1.0',
    '    Finished release [optimized]',
    'flash → stm32h7 @ 0x08000000',
    '  ████████████████ 100%',
    'verify ok · crc 0x3A7F19C2',
    'run hil-suite --rig 3',
    '  ✓ balance_under_load',
    '  ✓ soc_drift_24h',
    '  ✓ contactor_weld_detect',
    '  ✓ can_bus_off_recovery',
  ];
  const draw = (t: number) => {
    const [a, b, c] = screens;
    // A: wide display: CAN log left, cell voltages right
    a.g.fillStyle = '#03070c';
    a.g.fillRect(0, 0, a.w, a.h);
    a.g.font = `500 17px ${MONO_FONT}`;
    a.g.fillStyle = '#5fe8ff';
    a.g.fillText('CAN0 · 500 kbit/s · LIVE', 22, 30);
    a.g.fillStyle = 'rgba(95,232,255,0.25)';
    a.g.fillRect(22, 40, 560, 1);
    a.g.fillRect(610, 20, 1, 264);
    if (frameN % 2 === 0) {
      const id = (0x100 + Math.floor(Math.random() * 0x6ff))
        .toString(16)
        .toUpperCase()
        .padStart(3, '0');
      const bytes = Array.from({ length: 8 }, () =>
        Math.floor(Math.random() * 256)
          .toString(16)
          .toUpperCase()
          .padStart(2, '0'),
      ).join(' ');
      log.push(`${t.toFixed(3).padStart(9, ' ')}  0x${id}  8  ${bytes}`);
      if (log.length > 12) log.shift();
    }
    a.g.font = `400 16px ${MONO_FONT}`;
    log.forEach((l, i) => {
      a.g.fillStyle = i === log.length - 1 ? '#ffffff' : 'rgba(200,240,255,0.7)';
      a.g.fillText(l, 22, 64 + i * 19);
    });
    a.g.font = `500 17px ${MONO_FONT}`;
    a.g.fillStyle = '#b6ff3a';
    a.g.fillText('PACK 398.4 V · 96s', 640, 30);
    for (let i = 0; i < 24; i++) {
      const v =
        0.55 +
        0.175 * Math.sin(i * 1.7 + t * 0.8) +
        0.2 * Math.sin(i * 0.4 + t * 0.3) +
        hover * 0.25;
      const hgt = Math.max(0.1, Math.min(1, v)) * 220;
      a.g.fillStyle = v > 0.85 ? '#ff9a3c' : '#2bf0c0';
      a.g.fillRect(640 + i * 15, 280 - hgt, 10, hgt);
    }
    // B: vertical, left: LiDAR sweep
    b.g.fillStyle = 'rgba(4,4,10,0.35)';
    b.g.fillRect(0, 0, b.w, b.h);
    const cx2 = b.w / 2;
    const cy2 = b.h / 2 + 20;
    b.g.strokeStyle = 'rgba(255,43,214,0.35)';
    for (const r of [45, 90, 128]) {
      b.g.beginPath();
      b.g.arc(cx2, cy2, r, 0, Math.PI * 2);
      b.g.stroke();
    }
    const ang = t * 1.8;
    b.g.strokeStyle = '#ff2bd6';
    b.g.lineWidth = 2;
    b.g.beginPath();
    b.g.moveTo(cx2, cy2);
    b.g.lineTo(cx2 + Math.cos(ang) * 128, cy2 + Math.sin(ang) * 128);
    b.g.stroke();
    b.g.lineWidth = 1;
    b.g.fillStyle = '#ffd0f4';
    for (let k = 0; k < 18; k++) {
      const pa = ang - k * 0.05;
      const pr = 64 + 54 * Math.abs(Math.sin(pa * 3.1 + 1.3));
      b.g.fillRect(cx2 + Math.cos(pa) * pr, cy2 + Math.sin(pa) * pr, 2, 2);
    }
    b.g.fillStyle = '#04040a';
    b.g.fillRect(0, 0, b.w, 44);
    b.g.font = `500 16px ${MONO_FONT}`;
    b.g.fillStyle = '#ff7be6';
    b.g.fillText('LIDAR · 20 Hz', 16, 30);
    // C: vertical, right: build + flash + test log
    if (frameN % 5 === 0) {
      build.push(BUILD_LINES[(frameN / 5) % BUILD_LINES.length]);
      if (build.length > 22) build.shift();
    }
    c.g.fillStyle = '#05060a';
    c.g.fillRect(0, 0, c.w, c.h);
    c.g.font = `500 16px ${MONO_FONT}`;
    c.g.fillStyle = '#ff9a3c';
    c.g.fillText('~/fw · zsh', 16, 30);
    c.g.font = `400 13px ${MONO_FONT}`;
    build.forEach((l, i) => {
      c.g.fillStyle = l.includes('✓')
        ? '#b6ff3a'
        : l.startsWith(' ')
          ? 'rgba(220,230,255,0.65)'
          : '#e9f2ff';
      c.g.fillText(l, 14, 60 + i * 21);
    });
    if (Math.floor(t * 2) % 2 === 0) c.g.fillRect(14, 60 + build.length * 21 - 11, 8, 14);
    textures.forEach((tx) => (tx.needsUpdate = true));
  };
  draw(0);

  const deskPos = new THREE.Vector3(DESK.x, y + 1.2, DESK.z);
  // Every solid surface in the room casts and receives the downlight's shadow.
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    const mat = m.material as THREE.Material;
    if (mat.transparent || !(mat instanceof THREE.MeshStandardMaterial)) return;
    m.castShadow = true;
    m.receiveShadow = true;
  });

  // ~200 small static parts → one mesh per material (draw calls matter: the wet-street mirror
  // renders the scene a second time).
  mergeStatic(root);
  let shown = true;

  return {
    object: root,
    anchor: deskPos,
    /** Where to capture the room's own reflection map: the middle of the studio. */
    probe: new THREE.Vector3(cx, y + 1.6, cz),
    addSofa(sofa) {
      sofa.position.set(cx - 0.25, y + 0.02, z1 - T - 0.12);
      sofa.traverse((c) => {
        const m = (c as THREE.Mesh).material;
        if (!(m instanceof THREE.MeshStandardMaterial)) return;
        m.envMapIntensity = 0.5;
        // the cove light over the back wall, which no lamp here stands in for
        m.emissive.copy(m.color);
        m.map?.repeat.setScalar(4); // a fine weave; the folds keep their own size
        m.emissiveMap = m.map;
        m.emissiveIntensity = 0.13;
      });
      sofa.visible = shown;
      mergeStatic(sofa);
      root.add(sofa);
    },
    setEnvironment(tex: THREE.Texture) {
      root.traverse((o) => {
        const mat = (o as THREE.Mesh).material;
        if (mat instanceof THREE.MeshStandardMaterial) {
          mat.envMap = tex;
          mat.needsUpdate = true;
        }
      });
    },
    day(d) {
      skylight.intensity = 9 * d;
      if (dropsMat) dropsMat.color.copy(dropsNight).multiplyScalar(1 - 0.85 * d);
    },
    setHover(v) {
      hover = v;
    },
    update({ dt, t, camera }) {
      // The room is only seen through its south glass (or from inside): skip it otherwise.
      // (Lights stay on: toggling them would change every material's light count and recompile.)
      const seen =
        camera.position.z < z1 + 0.5 && camera.position.distanceToSquared(deskPos) < 400 * 400;
      if (seen !== shown) {
        shown = seen;
        for (const c of root.children) if (!(c as THREE.Light).isLight) c.visible = seen;
      }
      if (!seen) return;
      edgeMat.opacity = 0.4 + 0.5 * hover + 0.08 * Math.sin(t * 2);
      // Only legible from close by: don't redraw the screens from across the city.
      if (camera.position.distanceToSquared(deskPos) > 90 * 90) return;
      acc += dt;
      if (acc < 1 / 8) return;
      acc = 0;
      frameN++;
      draw(t);
    },
    dispose: () => textures.forEach((t) => t.dispose()),
  };
}
