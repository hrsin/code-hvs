import * as THREE from 'three';
import {
  blocks,
  ZONES,
  ROOM,
  SITES,
  FRONT,
  SKYWAYS,
  SKYWAY_HALF,
  SKYWAY_SPAN,
  crossStreetZ,
  type Block,
} from '../layout';
import { mulberry32, range, type Rng } from '../util';
import { createBuildingMaterial, createModelMaterial } from './buildingShader';
import { Placer, type Kit, type Placed } from './kit';
import { NEON_LIST, GLSL_COMMON, GLSL_OUTPUT, shared, COLORS } from '../shared';
import type { Facade, NorthFace, Part, RoofSign } from '../types';

interface Tower {
  x: number;
  z: number;
  w: number;
  d: number;
  h: number;
  y0: number;
  seed: number;
  lit: number;
  style: number;
  edge: number;
  crown?: number; // 0 flat, 1 slanted, 2 pointed (set on top tiers after the city is laid out)
  crownH?: number;
  crownP?: number;
  noCrown?: boolean;
  bridge?: boolean;
  model?: Placed; // stands here as a model (kit.ts): this box is only its outline, and is not drawn
}

export interface CityResult extends Part {
  facades: Facade[];
  northFaces: NorthFace[];
  roofSigns: RoofSign[];
  roofs: THREE.Vector3[]; // tops of the tallest towers (for searchlights)
  blinkers: THREE.Vector3[];
  /** Axis-aligned boxes of every tower piece (for coarse line-of-sight tests). */
  boxes: THREE.Box3[];
  /** Finds real walls and roofs on the models (null when the city is all generated boxes). */
  placer: Placer | null;
}

const tmp = new THREE.Object3D();

// The building models, when they are loaded (set per build).
let PLACER: Placer | null = null;

// Elevated roadways actually built (those the camera path leaves room for).
let SKY: { z: number; y: number }[] = [];

// Camera flight path (set per build): towers stay this far below and beside it.
let CORRIDOR: THREE.Vector3[] = [];

// Share of the towers' spires, needles and roof masts that are built (1 = all of them).
const SPIRES = 0.5;
const CLEAR_SIDE = 12;
const CLEAR_BELOW = 14;

function corridorLimit(x0: number, x1: number, z0: number, z1: number): number {
  let lim = Infinity;
  for (const p of CORRIDOR) {
    if (
      p.x > x0 - CLEAR_SIDE &&
      p.x < x1 + CLEAR_SIDE &&
      p.z > z0 - CLEAR_SIDE &&
      p.z < z1 + CLEAR_SIDE
    )
      lim = Math.min(lim, p.y - CLEAR_BELOW);
  }
  return lim;
}

function zoneLimit(x0: number, x1: number, z0: number, z1: number): number {
  let lim = corridorLimit(x0, x1, z0, z1);
  for (const zn of ZONES) {
    if (x1 > zn.x0 && x0 < zn.x1 && z1 > zn.z0 && z0 < zn.z1) lim = Math.min(lim, zn.maxH);
  }
  return lim;
}

/** Taller toward the middle of the avenue (the downtown), lower at the edges of the city. */
function downtown(z: number): number {
  return Math.exp(-Math.pow((z + 650) / 520, 2));
}

/**
 * Megastructure: a stepped plinth (two terraces), a narrower shaft, and often a heavier
 * "hammerhead" block on top that oversails the shaft.
 */
function megaTiers(out: Tower[], rng: Rng, b: Omit<Tower, 'y0'>): void {
  const b1 = range(rng, 10, 22);
  const b2 = range(rng, 8, 16);
  out.push({ ...b, h: b1, y0: 0 });
  const s1 = range(rng, 0.84, 0.9);
  out.push({ ...b, w: b.w * s1, d: b.d * s1, h: b2, y0: b1 });
  const s2 = range(rng, 0.74, 0.86);
  const y2 = b1 + b2;
  if (rng() < 0.55) {
    const headH = b.h * range(rng, 0.1, 0.18);
    const shaftTop = b.h - headH;
    out.push({ ...b, w: b.w * s2, d: b.d * s2, h: shaftTop - y2, y0: y2 });
    const sh = range(rng, 0.86, 0.96);
    out.push({
      ...b,
      w: b.w * sh,
      d: b.d * sh,
      h: headH,
      y0: shaftTop,
      edge: rng() < 0.4 ? 1 + Math.floor(rng() * 4) : b.edge,
    });
  } else {
    out.push({ ...b, w: b.w * s2, d: b.d * s2, h: b.h - y2, y0: y2 });
  }
}

function stackTiers(out: Tower[], rng: Rng, b: Omit<Tower, 'y0'>): void {
  if (b.h > 170 && rng() < 0.25) {
    megaTiers(out, rng, b);
    return;
  }
  const tiers = b.h > 70 && rng() < 0.75 ? (b.h > 150 && rng() < 0.6 ? 3 : 2) : 1;
  if (tiers === 1) {
    out.push({ ...b, y0: 0 });
    return;
  }
  const f1 = range(rng, 0.5, 0.72);
  const h1 = b.h * f1;
  out.push({ ...b, h: h1, y0: 0 });
  const s2 = range(rng, 0.62, 0.86);
  const h2 = tiers === 3 ? b.h * range(rng, 0.82, 0.92) : b.h;
  // Set the upper tier back off-centre sometimes: towers read less like stacked boxes.
  const ox = (rng() - 0.5) * b.w * (1 - s2) * 0.8;
  const oz = (rng() - 0.5) * b.d * (1 - s2) * 0.8;
  out.push({
    ...b,
    x: b.x + ox,
    z: b.z + oz,
    w: b.w * s2,
    d: b.d * s2,
    h: h2 - h1,
    y0: h1,
    edge: rng() < 0.3 ? 1 + Math.floor(rng() * 4) : b.edge,
  });
  if (tiers === 3) {
    const s3 = range(rng, 0.45, 0.7);
    out.push({
      ...b,
      x: b.x + ox,
      z: b.z + oz,
      w: b.w * s2 * s3,
      d: b.d * s2 * s3,
      h: b.h - h2,
      y0: h2,
      edge: 1 + Math.floor(rng() * 4),
    });
  }
}

let MODEL_RNG: Rng = Math.random;

function fillBlock(
  out: Tower[],
  facades: Facade[],
  northFaces: NorthFace[],
  roofSigns: RoofSign[],
  rng: Rng,
  blk: Block,
  density: number,
): void {
  const depthRows = blk.col === 0 ? 2 : rng() < 0.5 ? 1 : 2;
  const W = blk.x1 - blk.x0;
  const rowSplit = depthRows === 2 ? range(rng, 0.38, 0.55) : 1;
  const alley = depthRows === 2 ? range(rng, 1.5, 3) : 0;
  for (let r = 0; r < depthRows; r++) {
    // Row 0 is the one closest to the avenue.
    const near = blk.side === 1 ? blk.x0 : blk.x1;
    const dir = blk.side;
    const a = r === 0 ? 0 : W * rowSplit + alley / 2;
    const b = r === 0 ? W * rowSplit - alley / 2 : W;
    const rx0 = near + dir * a;
    const rx1 = near + dir * b;
    const xMin = Math.min(rx0, rx1);
    const xMax = Math.max(rx0, rx1);
    let z = blk.z1;
    while (z > blk.z0 + 6) {
      const lot = Math.min(range(rng, 12, 30), z - blk.z0);
      const gap = rng() < 0.15 ? range(rng, 1.5, 3) : 0.3; // a few narrow alleys; most buildings share a wall
      const zA = z - lot;
      z = zA - gap;
      if (lot < 8 || rng() > density) continue;
      const lim = zoneLimit(xMin, xMax, zA, zA + lot);
      if (lim <= 0) continue;
      const cz = zA + lot / 2;
      const cx = (xMin + xMax) / 2;
      const front = blk.col === 0 && r === 0;
      const dt = downtown(cz);
      const tall = Math.pow(rng(), 2.2);
      // Tall everywhere, with real spread between neighbours (a few true giants downtown).
      let h = front
        ? range(rng, 60, 125) + tall * 150 * (0.4 + dt)
        : range(rng, 95, 190) + (tall * (220 + 320 * dt)) / (1 + blk.col * 0.08);
      h = Math.min(h, lim);
      if (h < 8) continue;
      const inset = 0.3;
      const t: Omit<Tower, 'y0'> = {
        x: cx,
        z: cz,
        w: xMax - xMin - inset,
        d: lot - inset,
        h,
        seed: rng(),
        lit: range(rng, 0.07, 0.36),
        style: Math.floor(rng() * 4),
        edge: rng() < (front ? 0.25 : 0.12) ? 1 + Math.floor(rng() * 4) : 0,
      };
      const before = out.length;
      stackTiers(out, rng, t);
      if (PLACER) {
        // A model fills the lot instead of the stacked boxes (which still draw their random numbers, so every lot
        // keeps its place and height).
        const roofSign = front && h < 95;
        const n = out.length - before;
        out.length = before;
        // the stacks had neon on their upper tiers too: models get it more often instead
        if (!t.edge && MODEL_RNG() < (front ? 0.42 : 0.3)) t.edge = 1 + Math.floor(MODEL_RNG() * 4);
        const aInfo = new THREE.Vector4(t.seed, t.lit, t.style + 4 * t.edge, 0);
        const model = PLACER.add(
          MODEL_RNG,
          t,
          lim,
          { near: blk.col < 2 && cz > -1150, flat: roofSign, side: dir },
          aInfo,
        );
        for (let k = 0; k < n; k++) out.push({ ...t, h: model.body, y0: 0, model }); // trimmed to one below
      }
      if (front) {
        const base = out[before];
        northFaces.push({ x: base.x, z: base.z + base.d / 2, w: base.w, h: base.h });
      }
      // Rooftop billboard on low/mid front buildings (tall ones would hide it in their own crown).
      if (front && h < 95 && rng() < 0.5) {
        const top = out[out.length - 1];
        top.noCrown = true;
        const roofY = top.y0 + top.h;
        const w = Math.min(top.d * 0.8, 16);
        if (out.length - before === 1 || rng() < 0.5) {
          // facing the avenue, standing on the avenue edge of the roof
          roofSigns.push({
            x: top.x - dir * (top.w / 2 - 1),
            y: roofY + w / 4 + 1.2,
            z: top.z,
            rotY: dir > 0 ? -Math.PI / 2 : Math.PI / 2,
            w,
          });
        } else {
          // facing up-town (+Z), toward the camera as it arrives
          roofSigns.push({
            x: top.x,
            y: roofY + w / 4 + 1.2,
            z: top.z + top.d / 2 - 1,
            rotY: 0,
            w: Math.min(top.w * 0.8, 16),
          });
        }
      }
      if (PLACER) out.length = before + 1;
      if (front && Math.abs(near) <= FRONT + 0.01) {
        facades.push({
          x: near + dir * 0.4,
          nx: -dir as 1 | -1,
          z0: zA + 0.8,
          z1: zA + lot - 0.8,
          h: Math.min(h, h * 0.7 + 10),
        });
      }
    }
  }
}

function landmarks(out: Tower[]): void {
  const m = SITES.monolith;
  const tm = m.model;
  const design = PLACER?.kit.designs.find((d) => d.name === tm.design);
  if (PLACER && design) {
    // The experience tower: a stepped, faceted design in black mirror glass, its edges drawn in light (shader mode 2).
    const k = tm.w / design.w;
    const d = design.d * k;
    const model = PLACER.put(
      design,
      { x: tm.x, z: tm.z, w: tm.w, d },
      tm.h,
      0,
      new THREE.Vector4(2.913, 0.16, 2, 0),
    );
    out.push({
      x: tm.x,
      z: tm.z,
      w: tm.w,
      d,
      h: model.body,
      y0: 0,
      seed: 2.913,
      lit: 0.16,
      style: 2,
      edge: 0,
      noCrown: true,
      model,
    });
    return; // the studio tower is a model too (added in createBuildings)
  }
  // The monolith: a dark curtain-glass slab with a stepped crown.
  out.push({
    x: m.x,
    z: m.z,
    w: m.w,
    d: m.d,
    h: m.h * 0.82,
    y0: 0,
    seed: 2.913,
    lit: 0.16,
    style: 2,
    edge: 0,
    noCrown: true,
  });
  out.push({
    x: m.x + 4,
    z: m.z,
    w: m.w * 0.7,
    d: m.d * 0.72,
    h: m.h * 0.12,
    y0: m.h * 0.82,
    seed: 2.913,
    lit: 0.2,
    style: 2,
    edge: 1,
    noCrown: true,
  });
  out.push({
    x: m.x + 4,
    z: m.z,
    w: m.w * 0.36,
    d: m.d * 0.4,
    h: m.h * 0.06,
    y0: m.h * 0.94,
    seed: 0.913,
    lit: 0.6,
    style: 1,
    edge: 1,
    noCrown: true,
  });
  if (PLACER) return; // the studio tower is a model too (added in createBuildings)
  // The deck tower is built around the studio room: below it, above it, and three pieces of the
  // room's own floor (east, north, west sliver) so the room is a real hole in the building.
  const d = SITES.deck;
  const half = d.w / 2;
  const base = { seed: 1.377, lit: 0.35, style: 1, noCrown: true };
  const box = (
    x0: number,
    x1: number,
    z0: number,
    z1: number,
    y0: number,
    h: number,
    edge: number,
  ) =>
    out.push({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, w: x1 - x0, d: z1 - z0, h, y0, edge, ...base });
  const top = ROOM.y + ROOM.h;
  box(d.x - half, d.x + half, d.z - half, d.z + half, 0, ROOM.y, 0);
  box(d.x - half, d.x + half, d.z - half, d.z + half, top, d.h - top, 4);
  box(ROOM.x1, d.x + half, d.z - half, d.z + half, ROOM.y, ROOM.h, 0);
  box(d.x - half, ROOM.x1, ROOM.z1, d.z + half, ROOM.y, ROOM.h, 0);
  box(d.x - half, ROOM.x0, d.z - half, ROOM.z1, ROOM.y, ROOM.h, 0);
}

/** Pieces of the deck tower that end below its roof: no rooftop clutter on them (it would be in the room). */
function inDeckBelowTop(t: Tower): boolean {
  const d = SITES.deck;
  return Math.abs(t.x - d.x) <= d.w / 2 && Math.abs(t.z - d.z) <= d.w / 2 && t.y0 + t.h < d.h - 1;
}

function farRing(out: Tower[], rng: Rng): void {
  // Distant megastructures beyond the street grid: they make the skyline, the grid makes the city.
  for (let i = 0; i < 560; i++) {
    const ang = rng() * Math.PI * 2;
    const rad = range(rng, 820, 3300);
    const x = Math.cos(ang) * rad * 1.1;
    const z = -700 + Math.sin(ang) * rad;
    if (Math.abs(x) < 730 && z > -1560 && z < 260) continue;
    const behindHole = z < -1500 && x > -700 && x < 450;
    const w = range(rng, 40, 130);
    let h = range(rng, 200, 420) + Math.pow(rng(), 3) * 480;
    if (behindHole) h = Math.min(h, 380); // under the moons
    stackTiers(out, rng, {
      x,
      z,
      w,
      d: w * range(rng, 0.6, 1.3),
      h,
      seed: rng(),
      lit: range(rng, 0.15, 0.45),
      style: Math.floor(rng() * 4),
      edge: rng() < 0.18 ? 1 + Math.floor(rng() * 4) : 0,
    });
  }
}

export function createBuildings(
  seed: number,
  density = 0.98,
  corridor: THREE.Vector3[] = [],
  kit: Kit | null = null,
): CityResult {
  CORRIDOR = corridor;
  PLACER = kit && new Placer(kit);
  MODEL_RNG = mulberry32(seed + 31);
  const rng = mulberry32(seed);
  const towers: Tower[] = [];
  const facades: Facade[] = [];
  const roofSigns: RoofSign[] = [];
  const northFaces: NorthFace[] = [];
  for (const b of blocks()) fillBlock(towers, facades, northFaces, roofSigns, rng, b, density);
  landmarks(towers);
  PLACER?.thinSpires(mulberry32(seed + 43), SPIRES);
  farRing(towers, rng);

  SKY = SKYWAYS.map((s) => ({ z: crossStreetZ(s.k), y: s.y })).filter(
    (s) => corridorLimit(-SKYWAY_SPAN, SKYWAY_SPAN, s.z - SKYWAY_HALF, s.z + SKYWAY_HALF) > s.y + 4,
  );
  skyBridges(towers, rng);

  // Which tiers are a tower's top (nothing stacked on them), and what shape that top takes:
  // flat (with rooftop plant), slanted, or pointed (a spire or a truncated pyramid).
  const tops = new Set<Tower>();
  for (const t of towers) {
    const top = t.y0 + t.h;
    if (
      !towers.some(
        (o) =>
          o !== t &&
          Math.abs(o.y0 - top) < 0.01 &&
          Math.abs(o.x - t.x) < t.w / 2 &&
          Math.abs(o.z - t.z) < t.d / 2,
      )
    )
      tops.add(t);
  }
  const crng = mulberry32(seed + 7);
  const hrng = mulberry32(seed + 47);
  for (const t of tops) {
    if (t.noCrown || t.bridge || t.model || t.h < 30) continue;
    const r = crng();
    if (r < 0.36) continue;
    if (r < 0.68) {
      const dir = Math.floor(crng() * 4);
      const span = dir < 2 ? t.w : t.d;
      t.crown = 1;
      t.crownP = dir;
      t.crownH = Math.min(range(crng, 0.3, 0.8) * span, t.h * 0.45);
    } else {
      t.crown = 2;
      t.crownP = crng() < 0.55 ? 0.02 : range(crng, 0.18, 0.4);
      if (t.crownP < 0.1 && hrng() > SPIRES) t.crownP = range(hrng, 0.3, 0.5); // blunt instead of a needle
      t.crownH = Math.min(range(crng, 0.7, 1.9) * Math.min(t.w, t.d), t.h * 0.5);
    }
  }

  const group = new THREE.Group();
  group.name = 'city';
  const box = new THREE.BoxGeometry(1, 1, 1, 1, 2, 1);
  box.translate(0, 0.5, 0);
  const mat = createBuildingMaterial();
  const drawn = towers.filter((t) => !t.model);
  const mesh = new THREE.InstancedMesh(box, mat, drawn.length);
  const info = new Float32Array(drawn.length * 4);
  const crown = new Float32Array(drawn.length * 4);
  drawn.forEach((t, i) => {
    crown.set([t.crown ?? 0, t.crownH ?? 0, t.crownP ?? 0, 0], i * 4);
    tmp.position.set(t.x, t.y0, t.z);
    tmp.scale.set(t.w, t.h, t.d);
    tmp.updateMatrix();
    mesh.setMatrixAt(i, tmp.matrix);
    info.set([t.seed, t.lit, t.style + 4 * t.edge, t.y0], i * 4);
  });
  box.setAttribute('aInfo', new THREE.InstancedBufferAttribute(info, 4));
  box.setAttribute('aCrown', new THREE.InstancedBufferAttribute(crown, 4));
  mesh.computeBoundingSphere();
  mesh.frustumCulled = false;
  group.add(mesh);
  if (kit && PLACER) group.add(modelBatch(PLACER, mat), studioTower(kit, mat));

  // Rooftop clutter + neon tier trims + aircraft warning lights.
  const decorate = towers.filter((t) => t.h > 6 && Math.abs(t.z) < 2000 && !inDeckBelowTop(t));
  const roofBoxes: THREE.Matrix4[] = [];
  const tanks: THREE.Matrix4[] = [];
  const masts: THREE.Matrix4[] = [];
  const trims: { m: THREE.Matrix4; c: THREE.Color }[] = [];
  const blinkers: THREE.Vector3[] = [];
  const roofs: THREE.Vector3[] = [];
  const put = (
    list: THREE.Matrix4[],
    x: number,
    y: number,
    z: number,
    sx: number,
    sy: number,
    sz: number,
  ) => {
    tmp.position.set(x, y, z);
    tmp.scale.set(sx, sy, sz);
    tmp.rotation.set(0, 0, 0);
    tmp.updateMatrix();
    list.push(tmp.matrix.clone());
  };
  for (const t of decorate) {
    if (t.bridge) continue;
    if (t.model) {
      // models bring their own roofs and spires: only the aircraft light goes on top
      const tip = PLACER!.tip(t.model);
      if (tip.y > 70 && Math.abs(t.x) < 700) blinkers.push(tip.setY(tip.y + 0.5));
      if (t.model.body > 150) roofs.push(new THREE.Vector3(t.x, t.model.body, t.z));
      continue;
    }
    const crowned = (t.crown ?? 0) > 0;
    // trims wrap the shoulder of a crowned top
    const top = t.y0 + t.h - (crowned ? Math.min(t.crownH ?? 0, t.h * 0.6) : 0);
    const isTop = tops.has(t);
    if (t.edge > 0) {
      const c = NEON_LIST[(t.edge - 1) % NEON_LIST.length].clone().multiplyScalar(3.2);
      const th = 0.35;
      for (const [x, z, sx, sz] of [
        [t.x, t.z - t.d / 2, t.w + th, th],
        [t.x, t.z + t.d / 2, t.w + th, th],
        [t.x - t.w / 2, t.z, th, t.d + th],
        [t.x + t.w / 2, t.z, th, t.d + th],
      ]) {
        const l: THREE.Matrix4[] = [];
        put(l, x, top - 0.6, z, sx, th, sz);
        trims.push({ m: l[0], c });
      }
    }
    if (!isTop || Math.abs(t.x) > 700) continue;
    if (t.crown === 2) {
      // a needle on pointed tops, with the aircraft light at its tip
      const apex = t.y0 + t.h;
      const room = corridorLimit(t.x - t.w / 2, t.x + t.w / 2, t.z - t.d / 2, t.z + t.d / 2) - apex;
      if ((t.crownP ?? 1) < 0.1 && rng() < 0.7 && room > 14) {
        const mh = Math.min(range(rng, 12, 45), room);
        put(masts, t.x, apex - 1, t.z, 0.3, mh, 0.3);
        blinkers.push(new THREE.Vector3(t.x, apex + mh, t.z));
      } else blinkers.push(new THREE.Vector3(t.x, apex + 0.5, t.z));
      if (apex > 150) roofs.push(new THREE.Vector3(t.x, apex, t.z));
      continue;
    }
    if (crowned) continue;
    const n = Math.floor(rng() * 4);
    for (let i = 0; i < n; i++) {
      const px = t.x + (rng() - 0.5) * t.w * 0.7;
      const pz = t.z + (rng() - 0.5) * t.d * 0.7;
      if (rng() < 0.55)
        put(roofBoxes, px, top, pz, range(rng, 2, 6), range(rng, 1.2, 3.5), range(rng, 2, 6));
      else put(tanks, px, top, pz, range(rng, 1.4, 2.6), range(rng, 3, 5.5), range(rng, 1.4, 2.6));
    }
    const room = corridorLimit(t.x - t.w / 2, t.x + t.w / 2, t.z - t.d / 2, t.z + t.d / 2) - top;
    if (t.h + t.y0 > 90 && rng() < 0.55 && room > 10) {
      const mh = Math.min(range(rng, 8, 34), room);
      const px = t.x + (rng() - 0.5) * t.w * 0.4;
      const pz = t.z + (rng() - 0.5) * t.d * 0.4;
      const stands = hrng() < SPIRES;
      if (stands) put(masts, px, top, pz, 0.35, mh, 0.35);
      blinkers.push(new THREE.Vector3(px, top + (stands ? mh : 0) + 0.4, pz));
    }
    if (top > 150) roofs.push(new THREE.Vector3(t.x, top, t.z));
  }

  const dark = new THREE.MeshStandardMaterial({ color: '#1a1c24', roughness: 0.7, metalness: 0.4 });
  const addInst = (geo: THREE.BufferGeometry, list: THREE.Matrix4[], name: string) => {
    if (!list.length) return;
    const im = new THREE.InstancedMesh(geo, dark, list.length);
    list.forEach((m, i) => im.setMatrixAt(i, m));
    im.name = name;
    im.computeBoundingSphere();
    group.add(im);
  };
  const boxGeo = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
  addInst(boxGeo, roofBoxes, 'roof-boxes');
  addInst(new THREE.CylinderGeometry(1, 1, 1, 12).translate(0, 0.5, 0), tanks, 'tanks');
  addInst(new THREE.CylinderGeometry(0.4, 1, 1, 5).translate(0, 0.5, 0), masts, 'masts');

  // Exposed services on the side-street faces: risers and walkways climbing the dark walls.
  const pipes: THREE.Matrix4[] = [];
  const gantries: THREE.Matrix4[] = [];
  for (const t of towers) {
    if (
      t.y0 !== 0 ||
      t.bridge ||
      t.h < 40 ||
      Math.abs(t.x) > 600 ||
      t.z < -1500 ||
      t.z > 160 ||
      rng() > 0.45
    )
      continue;
    const sgn = rng() < 0.5 ? 1 : -1;
    const faceZ = t.z + sgn * (t.d / 2);
    const n = 1 + Math.floor(rng() * 3);
    for (let i = 0; i < n; i++) {
      const r = range(rng, 0.25, 0.6);
      const px = t.x + range(rng, -0.42, 0.42) * t.w;
      const ph = t.h * range(rng, 0.45, 0.98);
      let pz = faceZ;
      if (t.model) {
        const at = PLACER!.mount(
          new THREE.Vector3(px, ph / 2, faceZ),
          new THREE.Vector3(0, 0, sgn),
          2,
          ph,
          0.8,
          8,
        );
        if (!at) continue;
        pz = at.z;
      }
      put(pipes, px, 0, pz + sgn * (r + 0.3), r, ph, r);
    }
    const step = range(rng, 16, 30);
    const gw = range(rng, 0.3, 0.6) * t.w;
    const gx = t.x + range(rng, -0.25, 0.25) * (t.w - gw);
    for (let y = range(rng, 10, 20); y < t.h - 6; y += step) {
      if (rng() < 0.3) continue;
      let gz = faceZ;
      if (t.model) {
        const at = PLACER!.mount(
          new THREE.Vector3(gx, y, faceZ),
          new THREE.Vector3(0, 0, sgn),
          gw,
          1,
          0.8,
          8,
        );
        if (!at) continue;
        gz = at.z;
      }
      put(gantries, gx, y, gz + sgn * 0.9, gw, 0.3, 1.6);
      put(gantries, gx, y + 1.05, gz + sgn * 1.65, gw, 0.08, 0.08);
    }
  }
  const metal = new THREE.MeshStandardMaterial({
    color: '#141519',
    roughness: 0.42,
    metalness: 0.85,
  });
  for (const [geo, list, name] of [
    [new THREE.CylinderGeometry(1, 1, 1, 8).translate(0, 0.5, 0), pipes, 'pipes'],
    [boxGeo, gantries, 'gantries'],
  ] as const) {
    if (!list.length) continue;
    const im = new THREE.InstancedMesh(geo, metal, list.length);
    list.forEach((m, i) => im.setMatrixAt(i, m));
    im.name = name;
    im.computeBoundingSphere();
    group.add(im);
  }

  group.add(cables(towers, rng));
  const flares = gasFlares(towers, tops, rng);
  flares.forEach((f, i) => (mat.uniforms.uFlare.value as THREE.Vector4[])[i].set(f.x, f.y, f.z, 1));
  for (const f of flares) group.add(flareMesh(f, rng));
  group.add(hazeLayers());
  if (SKY.length) group.add(skywayMeshes());

  const trimMat = new THREE.MeshBasicMaterial({ toneMapped: false });
  if (trims.length) {
    const tm = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), trimMat, trims.length);
    trims.forEach((t, i) => {
      tm.setMatrixAt(i, t.m);
      tm.setColorAt(i, t.c);
    });
    tm.name = 'trims';
    tm.computeBoundingSphere();
    group.add(tm);
  }

  roofs.sort((a, b) => b.y - a.y);
  const boxes = towers.map(
    (t) =>
      new THREE.Box3(
        new THREE.Vector3(t.x - t.w / 2, t.y0, t.z - t.d / 2),
        new THREE.Vector3(t.x + t.w / 2, t.y0 + t.h, t.z + t.d / 2),
      ),
  );
  // Billboards stand on the real roof; where it is too broken up for one, there is none.
  const standing = roofSigns.filter((r) => {
    if (!PLACER) return true;
    const dx = Math.cos(r.rotY) * r.w * 0.42;
    const dz = -Math.sin(r.rotY) * r.w * 0.42;
    const ys = [-1, 0, 1].map((k) => PLACER!.roofAt(r.x + dx * k, r.z + dz * k));
    if (ys.some((y) => y === null)) return false;
    const top = Math.max(...(ys as number[]));
    if (top - Math.min(...(ys as number[])) > 6) return false;
    r.y = top + r.w / 4 + 1.2;
    return true;
  });
  return {
    object: group,
    day: (d: number) => void trimMat.color.setScalar(1 - 0.45 * d),
    facades,
    northFaces,
    roofSigns: standing,
    roofs: roofs.slice(0, 14),
    blinkers,
    boxes,
    placer: PLACER,
  };
}

/** Every model in the city in one draw call; whatever is out of view is skipped, building by building. */
function modelBatch(placer: Placer, city: THREE.ShaderMaterial): THREE.BatchedMesh {
  const designs = [...new Set(placer.placed.map((p) => p.design))];
  let v = 0;
  let n = 0;
  for (const d of designs) {
    v += d.geo.getAttribute('position').count;
    n += d.geo.index!.count;
  }
  const batch = new THREE.BatchedMesh(placer.placed.length, v, n, createModelMaterial(city));
  batch.name = 'models';
  batch.sortObjects = false;
  const ids = new Map(designs.map((d) => [d, batch.addGeometry(d.geo)]));
  for (const p of placer.placed) {
    const id = batch.addInstance(ids.get(p.design)!);
    batch.setMatrixAt(id, p.mesh.matrixWorld);
    batch.setColorAt(id, p.aInfo);
  }
  batch.computeBoundingSphere();
  return batch;
}

/** The tower the studio is in: modelled in place, with the studio's floor cut out of it. */
function studioTower(kit: Kit, city: THREE.ShaderMaterial): THREE.Mesh {
  const m = new THREE.Mesh(
    kit.studioTower,
    createModelMaterial(city, {
      uInfo: { value: new THREE.Vector4(0.377, 0.35, 1 + 4 * 4, 0) }, // amber strips, as before
      uFloor: { value: new THREE.Vector2(5.4, 77.3) },
    }),
  );
  m.name = 'studio-tower';
  return m;
}

// ---------------------------------------------------------------------------------------------
// Megacity dressing

/** Tiers stacked on a base tier (the base included), bottom to top. */
function stackOf(towers: Tower[], base: Tower): Tower[] {
  return towers
    .filter(
      (o) =>
        !o.bridge &&
        Math.abs(o.x - base.x) < base.w / 2 &&
        Math.abs(o.z - base.z) < base.d / 2 &&
        o.y0 >= base.y0,
    )
    .sort((a, b) => a.y0 - b.y0);
}
const tierAt = (stack: Tower[], y: number, h: number) =>
  stack.find((t) => t.y0 <= y && t.y0 + t.h >= y + h);

/** Enclosed walkways spanning cross streets between facing towers, well clear of the camera. */
function skyBridges(towers: Tower[], rng: Rng): void {
  const bases = towers.filter(
    (t) =>
      t.y0 === 0 &&
      !t.noCrown &&
      Math.abs(t.x) > FRONT &&
      Math.abs(t.x) < 420 &&
      t.z > -1500 &&
      t.z < 160 &&
      t.h > 60,
  );
  const added: Tower[] = [];
  for (const a of bases) {
    for (const b of bases) {
      if (a === b || Math.sign(a.x) !== Math.sign(b.x)) continue;
      const gap = a.z - a.d / 2 - (b.z + b.d / 2); // a north of b
      if (gap < 12 || gap > 30) continue;
      if (rng() > 0.35) continue;
      const sa = stackOf(towers, a);
      const sb = stackOf(towers, b);
      const bh = range(rng, 4.5, 7);
      const y = range(rng, 28, Math.min(a.h, b.h, 160) - 8);
      const ta = tierAt(sa, y, bh);
      const tb = tierAt(sb, y, bh);
      if (!ta || !tb || y < 26) continue;
      const x0 = Math.max(ta.x - ta.w / 2, tb.x - tb.w / 2) + 2;
      const x1 = Math.min(ta.x + ta.w / 2, tb.x + tb.w / 2) - 2;
      if (x1 - x0 < 7) continue;
      const bw = Math.min(x1 - x0, range(rng, 6, 11));
      const cx = range(rng, x0 + bw / 2, x1 - bw / 2);
      const zN = ta.z - ta.d / 2;
      const zS = tb.z + tb.d / 2;
      if (SKY.some((k) => k.z > zS && k.z < zN)) continue;
      if (corridorLimit(cx - bw / 2, cx + bw / 2, zS, zN) < y + bh + 4) continue;
      let z0 = zS;
      let z1 = zN;
      if (PLACER) {
        // reach in to the models' real walls at both ends
        const mid = new THREE.Vector3(cx, y + bh / 2, (zN + zS) / 2);
        const toN = PLACER.mount(
          new THREE.Vector3(cx, mid.y, zN),
          new THREE.Vector3(0, 0, -1),
          bw,
          bh,
          3,
          7,
        );
        const toS = PLACER.mount(
          new THREE.Vector3(cx, mid.y, zS),
          new THREE.Vector3(0, 0, 1),
          bw,
          bh,
          3,
          7,
        );
        if (!toN || !toS) continue;
        z1 = toN.z + 2;
        z0 = toS.z - 2;
      }
      const br: Tower = {
        x: cx,
        z: (z1 + z0) / 2,
        w: bw,
        d: z1 - z0 + 0.4,
        h: bh,
        y0: y,
        seed: rng(),
        lit: 0.55,
        style: 1,
        edge: rng() < 0.3 ? 1 + Math.floor(rng() * 4) : 0,
        noCrown: true,
        bridge: true,
      };
      if (added.some((o) => Math.abs(o.x - br.x) < 30 && Math.abs(o.z - br.z) < 30)) continue;
      added.push(br);
    }
  }
  towers.push(...added);
}

/** Sagging power and data cables strung across the avenue and side streets. */
function cables(towers: Tower[], rng: Rng): THREE.LineSegments {
  const near = CORRIDOR.filter((p) => Math.abs(p.x) < 160);
  const pts: number[] = [];
  const front = towers.filter(
    (t) => t.y0 === 0 && !t.bridge && Math.abs(t.z) < 1500 && Math.abs(t.x) < 300 && t.h > 30,
  );
  const tryCable = (a: THREE.Vector3, b: THREE.Vector3, sag: number) => {
    if (PLACER) {
      // both ends on a real wall
      const dir = b.clone().sub(a).normalize();
      const mid = a.clone().add(b).multiplyScalar(0.5);
      const half = a.distanceTo(b) / 2;
      const da = PLACER.cast(mid, dir.clone().negate(), half + 16);
      const db = PLACER.cast(mid, dir, half + 16);
      if (da === null || db === null) return false;
      a = mid.clone().addScaledVector(dir, -da);
      b = mid.clone().addScaledVector(dir, db);
    }
    const seg = 14;
    const line: THREE.Vector3[] = [];
    for (let i = 0; i <= seg; i++) {
      const f = i / seg;
      const p = new THREE.Vector3().lerpVectors(a, b, f);
      p.y -= sag * 4 * f * (1 - f);
      line.push(p);
    }
    if (SKY.some((k) => (k.z - a.z) * (k.z - b.z) <= 0 || Math.abs(k.z - a.z) < 10)) return false;
    for (const p of line) for (const c of near) if (c.distanceToSquared(p) < 9 * 9) return false;
    for (let i = 0; i < seg; i++) pts.push(...line[i].toArray(), ...line[i + 1].toArray());
    return true;
  };
  let made = 0;
  for (const a of front) {
    if (made > 160) break;
    if (rng() > 0.5) continue;
    const top = Math.min(a.h - 4, 150);
    if (top < 22) continue;
    if (Math.abs(a.x) - a.w / 2 < FRONT + 2 && a.x > 0) {
      // across the avenue to a facing tower
      const b = front.find(
        (o) => o.x < 0 && Math.abs(o.x) - o.w / 2 < FRONT + 2 && Math.abs(o.z - a.z) < 20,
      );
      if (!b) continue;
      const y = range(rng, 18, Math.min(top, b.h - 4));
      const z = (a.z + b.z) / 2 + range(rng, -5, 5);
      if (
        tryCable(
          new THREE.Vector3(a.x - a.w / 2, y, z),
          new THREE.Vector3(b.x + b.w / 2, y + range(rng, -6, 6), z),
          range(rng, 2, 6),
        )
      )
        made++;
    } else {
      // across the side street to the next tower south
      const b = front.find(
        (o) =>
          o !== a &&
          Math.abs(o.x - a.x) < (a.w + o.w) / 2 - 4 &&
          a.z - a.d / 2 - (o.z + o.d / 2) > 10 &&
          a.z - a.d / 2 - (o.z + o.d / 2) < 40,
      );
      if (!b) continue;
      const y = range(rng, 14, Math.min(top, b.h - 4));
      const xl = Math.max(a.x - a.w / 2, b.x - b.w / 2) + 1;
      const xr = Math.min(a.x + a.w / 2, b.x + b.w / 2) - 2;
      const x = range(rng, xl, Math.max(xl, xr));
      for (let k = 0; k < 1 + Math.floor(rng() * 3); k++) {
        if (
          tryCable(
            new THREE.Vector3(x + k * 0.6, y - k * 0.8, a.z - a.d / 2),
            new THREE.Vector3(x + k * 0.6, y - k * 0.8 + range(rng, -3, 3), b.z + b.d / 2),
            range(rng, 1.5, 4),
          )
        )
          made++;
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  const lines = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: '#07080b' }));
  lines.name = 'cables';
  return lines;
}

/** Gas flares burning on a few flat industrial roofs (positions light the walls via uFlare). */
function gasFlares(towers: Tower[], tops: Set<Tower>, rng: Rng): THREE.Vector3[] {
  const cand = towers
    .filter(
      (t) =>
        tops.has(t) &&
        !t.crown &&
        !t.noCrown &&
        !t.bridge &&
        t.y0 + t.h > 150 &&
        Math.abs(t.x) > FRONT + 20 &&
        Math.abs(t.x) < 420 &&
        t.z > -1450 &&
        t.z < 0,
    )
    .sort(() => rng() - 0.5);
  const out: THREE.Vector3[] = [];
  for (const t of cand) {
    if (out.length >= 6) break;
    const p = new THREE.Vector3(
      t.x + range(rng, -0.25, 0.25) * t.w,
      0,
      t.z + range(rng, -0.25, 0.25) * t.d,
    );
    const top = (t.model ? PLACER!.roofAt(p.x, p.z) : null) ?? t.y0 + t.h;
    if (t.model && t.model.design.body < t.model.design.h * 0.85) continue; // not beside a spire
    if (t.model?.design.name.endsWith('_bare') || top > 330) continue; // nor where one was taken off, nor up on the skyline: a flame there looks like one
    p.y = top + 16;
    if (out.some((o) => o.distanceTo(p) < 180)) continue;
    if (corridorLimit(p.x - 20, p.x + 20, p.z - 20, p.z + 20) < top + 40) continue;
    out.push(p);
  }
  return out;
}

const flameVert = /* glsl */ `
uniform vec2 uSize;
varying vec2 vUv;
void main(){
  vUv = uv;
  vec3 c = (modelMatrix * vec4(0., 0., 0., 1.)).xyz;
  vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
  vec3 wp = c + right * position.x * uSize.x + vec3(0., 1., 0.) * (position.y + 0.5) * uSize.y;
  gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.);
}
`;
const flameFrag = /* glsl */ `
${GLSL_COMMON}
uniform float uSeed;
varying vec2 vUv;
void main(){
  float n = fbm(vec2(vUv.x * 3. + uSeed, vUv.y * 2.2 - uTime * 2.6));
  float lean = (n - 0.5) * 0.35 * vUv.y;
  float w = (1. - vUv.y) * 0.32 + 0.04;
  float d = abs(vUv.x - 0.5 + lean);
  float body = smoothstep(w, 0.0, d) * smoothstep(1.0, 0.15, vUv.y + (n - 0.5) * 0.6) * smoothstep(0., 0.06, vUv.y);
  float core = smoothstep(w * 0.35, 0.0, d) * smoothstep(0.45, 0.05, vUv.y);
  vec3 col = mix(vec3(1.0, 0.55, 0.15), vec3(0.9, 0.18, 0.03), smoothstep(0.1, 0.8, vUv.y)) * body * (1.6 - .5 * uDay) + vec3(1.0, 0.8, 0.5) * core * 1.2;
  gl_FragColor = vec4(col, 1.);
  ${GLSL_OUTPUT}
}
`;
function flareMesh(p: THREE.Vector3, rng: Rng): THREE.Group {
  const g = new THREE.Group();
  const stack = new THREE.Mesh(
    new THREE.CylinderGeometry(1.2, 2, 16, 10).translate(0, 8, 0),
    new THREE.MeshStandardMaterial({ color: '#16171a', roughness: 0.5, metalness: 0.7 }),
  );
  stack.position.set(p.x, p.y - 16, p.z);
  g.add(stack);
  const flame = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.ShaderMaterial({
      name: 'flame',
      vertexShader: flameVert,
      fragmentShader: flameFrag,
      uniforms: {
        ...shared,
        uSize: { value: new THREE.Vector2(16, 46) },
        uSeed: { value: rng() * 10 },
      },
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  flame.position.copy(p).y -= 0.5;
  flame.frustumCulled = false;
  g.add(flame);
  g.name = 'flare';
  return g;
}

const hazeVert = /* glsl */ `
varying vec3 vW;
void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }
`;
const hazeFrag = /* glsl */ `
${GLSL_COMMON}
uniform vec3 uA; uniform vec3 uB; uniform float uK; uniform float uSeed;
varying vec3 vW;
void main(){
  float n = fbm(vW.xz * 0.0035 + vec2(uTime * 0.006, uTime * 0.004) + uSeed);
  float a = smoothstep(0.38, 0.85, n);
  vec3 c = mix(uA, uB, smoothstep(0.35, 0.65, noise2(vW.xz * 0.0015 + uSeed * 3.)));
  vec3 vd = normalize(vW - cameraPosition);
  float grazing = smoothstep(0.02, 0.22, abs(vd.y)); // never a hard line when seen edge-on
  float fade = smoothstep(2600., 500., length(vW.xz - cameraPosition.xz));
  gl_FragColor = vec4(c * a * uK * grazing * fade * (1. - uDay), 1.);
  ${GLSL_OUTPUT}
}
`;
/** Thin drifting haze between the towers, lit from below by the street (sodium and neon). */
function hazeLayers(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'haze';
  [
    [16, 0.07, 1.3],
    [42, 0.05, 4.7],
    [85, 0.03, 8.1],
  ].forEach(([y, k, seed]) => {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(5200, 5200),
      new THREE.ShaderMaterial({
        name: 'haze',
        vertexShader: hazeVert,
        fragmentShader: hazeFrag,
        uniforms: {
          ...shared,
          uA: { value: new THREE.Color(1.0, 0.5, 0.2) },
          uB: { value: COLORS.violet.clone() },
          uK: { value: k },
          uSeed: { value: seed },
        },
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    m.rotation.x = -Math.PI / 2;
    m.position.set(0, y, -700);
    m.renderOrder = 3;
    g.add(m);
  });
  return g;
}

// ---------------------------------------------------------------------------------------------
// Skyways: elevated expressways crossing the whole city along X, with moving traffic lights.

const trafficVert = /* glsl */ `
varying vec2 vP;
void main(){ vec4 w = modelMatrix * vec4(position, 1.); vP = w.xz; gl_Position = projectionMatrix * viewMatrix * w; }
`;
const trafficFrag = /* glsl */ `
${GLSL_COMMON}
uniform float uZ;
varying vec2 vP;
// Four lanes: two westbound (white headlights toward +x viewers), two eastbound (red tails).
void main(){
  float lz = vP.y - uZ;
  float lane = floor((lz + 6.) / 3.);
  float lc = fract((lz + 6.) / 3.) - 0.5;
  float dir = lane < 1.5 ? 1. : -1.;
  float x = vP.x * dir + uTime * (lane == 0. || lane == 3. ? 26. : 19.);
  float cell = floor(x / 14.);
  float h = hash11(cell * 7.13 + lane * 31.7);
  float f = fract(x / 14.);
  float car = step(0.45, h) * smoothstep(0.0, 0.05, f) * smoothstep(0.28, 0.22, f);
  float pair = smoothstep(0.42, 0.25, abs(abs(lc) - 0.22)); // two lamps per car
  vec3 c = dir > 0. ? vec3(1.0, 0.9, 0.75) * 2.2 : vec3(1.0, 0.12, 0.06) * 1.8;
  vec3 col = c * car * pair * (1. - .55 * uDay);
  col = applyFog(col, vec3(vP.x, 0., vP.y));
  gl_FragColor = vec4(col, 1.);
  ${GLSL_OUTPUT}
}
`;
function skywayMeshes(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'skyways';
  const L = SKYWAY_SPAN * 2;
  const deckMat = new THREE.MeshStandardMaterial({
    color: '#101115',
    roughness: 0.55,
    metalness: 0.7,
  });
  const lightA = new THREE.MeshBasicMaterial({
    color: COLORS.amber.clone().multiplyScalar(2.4),
    toneMapped: false,
  });
  const lightB = new THREE.MeshBasicMaterial({
    color: COLORS.cyan.clone().multiplyScalar(2.0),
    toneMapped: false,
  });
  const pierMat = new THREE.MeshStandardMaterial({
    color: '#0c0d10',
    roughness: 0.8,
    metalness: 0.3,
  });
  SKY.forEach((s, i) => {
    const deck = new THREE.Mesh(new THREE.BoxGeometry(L, 1.6, SKYWAY_HALF * 2), deckMat);
    deck.position.set(0, s.y - 0.8, s.z);
    g.add(deck);
    for (const side of [-1, 1]) {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(L, 1.1, 0.3), deckMat);
      wall.position.set(0, s.y + 0.55, s.z + side * (SKYWAY_HALF - 0.15));
      g.add(wall);
      const strip = new THREE.Mesh(new THREE.BoxGeometry(L, 0.18, 0.1), i % 2 ? lightB : lightA);
      strip.position.set(0, s.y - 1.2, s.z + side * (SKYWAY_HALF + 0.02));
      g.add(strip);
    }
    // piers on the cross street's centre line, between the avenue and the block edges
    for (let x = -SKYWAY_SPAN + 40; x < SKYWAY_SPAN; x += 94) {
      if (Math.abs(x) < 30) continue;
      const pier = new THREE.Mesh(
        new THREE.BoxGeometry(2.4, s.y - 1.6, 2.4).translate(0, (s.y - 1.6) / 2, 0),
        pierMat,
      );
      pier.position.set(x, 0, s.z);
      g.add(pier);
    }
    const traffic = new THREE.Mesh(
      new THREE.PlaneGeometry(L, 12).rotateX(-Math.PI / 2),
      new THREE.ShaderMaterial({
        name: 'skyway-traffic',
        vertexShader: trafficVert,
        fragmentShader: trafficFrag,
        uniforms: { ...shared, uZ: { value: s.z } },
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    traffic.position.set(0, s.y + 0.06, s.z);
    g.add(traffic);
  });
  return g;
}
