import * as THREE from 'three';
import { mulberry32, range, clamp } from '../util';
import {
  SKYWAYS,
  crossStreetZ,
  AVENUE_HALF,
  STREET_HALF,
  CITY_Z_MIN,
  CITY_Z_MAX,
  LANE_W,
} from '../layout';
import {
  flyerLights,
  flyerMaterial,
  hullGeometry,
  hullMaterial,
  lightsGeometry,
  trailGeometry,
  trailMaterial,
} from './vehicles';
import { TIERS, type Tier } from '../quality';
import type { Part } from '../types';

// Two traffic systems share the same hull:
//  - flyers (their own model when it is loaded): a few lanes in the air at different altitudes and speeds, with light trails;
//  - ground cars: lanes on the avenue and cross streets, car-following + traffic signals.

export const SIGNAL_CYCLE = 18;
/** 0 green, 1 amber, 2 red for the avenue (axis 0) or the cross streets (axis 1). */
export function signalState(axis: 0 | 1, t: number): 0 | 1 | 2 {
  const p = t % SIGNAL_CYCLE;
  if (axis === 0) return p < 8 ? 0 : p < 10 ? 1 : 2;
  return p >= 10 && p < 16 ? 0 : p >= 16 ? 1 : 2;
}

interface Flyer {
  axis: 'z' | 'x';
  a: number; // fixed coordinate across the lane
  y: number;
  s: number;
  v: number;
  span: [number, number];
}
interface Car {
  lane: number;
  u: number; // progress along the lane in its travel direction
  v: number;
  vmax: number;
}
interface Lane {
  axis: 'z' | 'x';
  a: number; // fixed coordinate
  dir: 1 | -1;
  len: [number, number]; // in progress units
  stops: number[]; // progress values of stop lines
}

const STOP_OFFSET = STREET_HALF + 4.8;

export function createTraffic(
  tier: Tier,
  seed: number,
  flyerModel?: THREE.BufferGeometry,
): Part & { flyerCount(): number } {
  const rng = mulberry32(seed ^ 0x7aff);
  const group = new THREE.Group();
  group.name = 'traffic';
  const MAXF = TIERS.high.flyers;
  const MAXC = TIERS.high.cars;

  // ---------- flyers ----------
  const flyers: Flyer[] = [];
  for (let i = 0; i < MAXF; i++) {
    const axis = rng() < 0.7 ? 'z' : 'x';
    // well above the metro viaduct (42 m) and its stations
    const y = range(rng, 75, 230) * (rng() < 0.2 ? 1.4 : 1);
    if (axis === 'z') {
      // lanes over the avenue and the parallel streets, never through the camera's stations
      const a =
        (rng() < 0.5 ? -1 : 1) *
        (rng() < 0.55 ? range(rng, 2, 11) : 104 + Math.floor(rng() * 3) * 94 + range(rng, -4, 4));
      flyers.push({
        axis,
        a,
        y,
        s: range(rng, -1500, 200),
        v: range(rng, 22, 60) * (rng() < 0.5 ? 1 : -1),
        span: [-1500, 200],
      });
    } else {
      let k = 1 + Math.floor(rng() * 15);
      if (SKYWAYS.some((s) => s.k === k)) k = k + 1;
      flyers.push({
        axis,
        a: crossStreetZ(k) + range(rng, -3, 3),
        y,
        s: range(rng, -600, 600),
        v: range(rng, 22, 55) * (rng() < 0.5 ? 1 : -1),
        span: [-600, 600],
      });
    }
  }

  // ---------- ground lanes ----------
  const lanes: Lane[] = [];
  for (const side of [-1, 1] as const) {
    for (let l = 0; l < 3; l++) {
      const x = side * (LANE_W / 2 + l * LANE_W);
      const dir: 1 | -1 = side > 0 ? -1 : 1; // right-hand traffic, facing -Z means +X is the right
      const stops: number[] = [];
      for (let k = 0; crossStreetZ(k) > CITY_Z_MIN; k++)
        stops.push(dir * crossStreetZ(k) - STOP_OFFSET);
      const lo = dir === 1 ? CITY_Z_MIN : -CITY_Z_MAX;
      lanes.push({ axis: 'z', a: x, dir, len: [lo, lo + (CITY_Z_MAX - CITY_Z_MIN)], stops });
    }
  }
  for (let k = 1; k < 14; k++) {
    for (const dir of [-1, 1] as const) {
      const z = crossStreetZ(k) + dir * 3;
      lanes.push({ axis: 'x', a: z, dir, len: [-680, 680], stops: [-(AVENUE_HALF + 4.8)] });
    }
  }
  const cars: Car[] = [];
  for (let i = 0; i < MAXC; i++) {
    const lane =
      i < MAXC * 0.65 ? Math.floor(rng() * 6) : 6 + Math.floor(rng() * (lanes.length - 6));
    const L = lanes[lane];
    const vmax = L.axis === 'z' ? range(rng, 13, 19) : range(rng, 9, 13);
    cars.push({ lane, u: range(rng, L.len[0], L.len[1]), v: vmax, vmax });
  }

  // ---------- meshes ----------
  const hull = hullGeometry();
  const hullMat = hullMaterial();
  const lights = lightsGeometry();
  const total = MAXF + MAXC;
  const headMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(5, 5.2, 6),
    toneMapped: false,
  });
  const tailMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(6, 0.35, 0.5),
    toneMapped: false,
  });
  const hulls = new THREE.InstancedMesh(hull, hullMat, total);
  const heads = new THREE.InstancedMesh(lights.head, headMat, total);
  const tails = new THREE.InstancedMesh(lights.tail, tailMat, total);
  // The flying cars: one model, painted per car, its lamps where the model has them.
  const fly = flyerModel && {
    body: new THREE.InstancedMesh(flyerModel, flyerMaterial(), MAXF),
    heads: new THREE.InstancedMesh(flyerLights().head, headMat, MAXF),
    tails: new THREE.InstancedMesh(flyerLights().tail, tailMat, MAXF),
  };
  if (fly) {
    const paints = ['#1b2740', '#3a0f1c', '#22252c', '#4a4d55', '#0f3034', '#54361c'].map(
      (c) => new THREE.Color(c),
    );
    for (let i = 0; i < MAXF; i++) fly.body.setColorAt(i, paints[i % paints.length]);
    for (const m of Object.values(fly)) {
      m.frustumCulled = false;
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      m.userData.moving = true;
      group.add(m);
    }
  }
  const trails = new THREE.InstancedMesh(trailGeometry(), trailMaterial(), MAXF);
  const trailColor = new Float32Array(MAXF * 3);
  const palette = [
    new THREE.Color(1.0, 0.15, 0.25),
    new THREE.Color(0.1, 0.9, 1.0),
    new THREE.Color(1.0, 0.2, 0.85),
    new THREE.Color(1.0, 0.55, 0.15),
  ];
  for (let i = 0; i < MAXF; i++) {
    const c = palette[Math.floor(rng() * palette.length)];
    trailColor.set([c.r, c.g, c.b], i * 3);
  }
  trails.geometry.setAttribute('aColor', new THREE.InstancedBufferAttribute(trailColor, 3));
  for (const m of [hulls, heads, tails, trails]) {
    m.frustumCulled = false;
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    group.add(m);
  }

  let nf = TIERS[tier].flyers;
  let nc = TIERS[tier].cars;
  const o = new THREE.Object3D();
  const byLane: Car[][] = lanes.map(() => []);
  cars.forEach((c) => byLane[c.lane].push(c));

  const place = (
    i: number,
    x: number,
    y: number,
    z: number,
    heading: number,
    bank: number,
    scale: number,
  ) => {
    o.position.set(x, y, z);
    o.rotation.set(0, heading, bank);
    o.scale.setScalar(fly && i < nf ? 1 : scale); // the model is life-size already
    o.updateMatrix();
    if (fly && i < nf) {
      fly.body.setMatrixAt(i, o.matrix);
      fly.heads.setMatrixAt(i, o.matrix);
      fly.tails.setMatrixAt(i, o.matrix);
      o.scale.setScalar(0); // and takes the simple hull's place
      o.updateMatrix();
    }
    hulls.setMatrixAt(i, o.matrix);
    heads.setMatrixAt(i, o.matrix);
    tails.setMatrixAt(i, o.matrix);
  };

  return {
    object: group,
    day(d) {
      headMat.color.setRGB(5, 5.2, 6).multiplyScalar(1 - 0.7 * d);
      tailMat.color.setRGB(6, 0.35, 0.5).multiplyScalar(1 - 0.8 * d);
    },
    flyerCount: () => nf,
    setTier(t) {
      nf = TIERS[t].flyers;
      nc = TIERS[t].cars;
    },
    update({ dt, t }) {
      let i = 0;
      for (let f = 0; f < nf; f++, i++) {
        const fl = flyers[f];
        fl.s += fl.v * dt;
        const [lo, hi] = fl.span;
        if (fl.s > hi) fl.s = lo;
        if (fl.s < lo) fl.s = hi;
        const bob = Math.sin(t * 0.7 + f) * 0.6;
        const heading =
          fl.axis === 'z' ? (fl.v > 0 ? 0 : Math.PI) : fl.v > 0 ? Math.PI / 2 : -Math.PI / 2;
        const x = fl.axis === 'z' ? fl.a : fl.s;
        const z = fl.axis === 'z' ? fl.s : fl.a;
        place(i, x, fl.y + bob, z, heading, Math.sin(t * 0.5 + f) * 0.05, 1.15);
        o.position.set(x, fl.y + bob + (fly ? 0 : 0.6), z);
        o.rotation.set(0, heading, 0);
        o.translateZ(-2.4);
        o.scale.set(1.3, 1.3, Math.abs(fl.v) * 0.9);
        o.updateMatrix();
        trails.setMatrixAt(f, o.matrix);
      }
      trails.count = nf;

      for (let l = 0; l < lanes.length; l++) {
        const L = lanes[l];
        const list = byLane[l];
        list.sort((a, b) => a.u - b.u);
        const sig = signalState(L.axis === 'z' ? 0 : 1, t);
        for (let k = 0; k < list.length; k++) {
          const c = list[k];
          let target = c.vmax;
          if (sig !== 0) {
            for (const s of L.stops) {
              const d = s - c.u;
              if (d > 0.5 && d < 45) {
                target = Math.min(target, Math.sqrt(2 * 6 * Math.max(d - 1, 0)));
                break;
              }
            }
          }
          const ahead = list[k + 1];
          if (ahead) target = Math.min(target, Math.max(0, (ahead.u - c.u - 7) * 0.9));
          const acc = target > c.v ? 4 : 9;
          c.v += clamp(target - c.v, -acc * dt, acc * dt);
          c.u += c.v * dt;
          if (c.u > L.len[1]) c.u = L.len[0];
        }
      }
      let drawn = 0;
      for (let k = 0; k < nc; k++, i++) {
        const c = cars[k];
        const L = lanes[c.lane];
        const along = c.u * L.dir;
        const x = L.axis === 'z' ? L.a : along;
        const z = L.axis === 'z' ? along : L.a;
        const heading =
          L.axis === 'z' ? (L.dir > 0 ? 0 : Math.PI) : L.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
        place(i, x, 0.05, z, heading, 0, 1);
        drawn++;
      }
      hulls.count = heads.count = tails.count = nf + drawn;
      if (fly)
        for (const m of Object.values(fly)) {
          m.count = nf;
          m.instanceMatrix.needsUpdate = true;
        }
      hulls.instanceMatrix.needsUpdate = true;
      heads.instanceMatrix.needsUpdate = true;
      tails.instanceMatrix.needsUpdate = true;
      trails.instanceMatrix.needsUpdate = true;
    },
  };
}
