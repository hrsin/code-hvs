/** What runs through the city and stands round it: the river (ADR-142), the metro (143), the backdrop (144) and the walls' coatings (145). */
import { readFileSync } from 'node:fs';
import { Box3, Mesh, Raycaster, Vector3 } from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import type { Sky } from '@core/city/halcyon/engine/sky';
import { MIDDLE } from '@core/city/halcyon/city/backdrop-site';
import { Backdrop } from '@core/city/halcyon/city/backdrop';
import { clearance } from '@core/city/halcyon/city/clearance';
import { RIVER, toRiver } from '@core/city/halcyon/city/corridors';
import { Kit } from '@core/city/halcyon/city/kit';
import { geometries } from '@core/city/halcyon/city/kit-geometry';
import { GLAZES, glazeOf } from '@core/city/halcyon/city/glaze';
import { withinWorld, WORLD } from '@core/city/halcyon/city/limit';
import { MIDDLES, NETWORK, STATIONS, toBeams } from '@core/city/halcyon/city/metro-plan';
import { LOWS, TOWERS } from '@core/city/halcyon/city/plan';
import { floorAt, SKIM_Y } from '@core/city/halcyon/city/river-plan';
import { SKINS } from '@core/city/halcyon/city/skins';
import { planCity } from '@core/city/halcyon/city/skyline-plan';
import { ground } from '@core/city/halcyon/city/street';
import { SURFACES } from '@core/city/halcyon/city/surfaces';
import { HOLD, place, RUN, STOPS, trainAt } from '@core/city/halcyon/life/aloft/timetable';

// once for the whole file: it is the expensive part
const plan = planCity(clearance([new Vector3(0, 300, 1200), new Vector3(0, 300, -1400)]), false);
const buildings = [
  ...plan.towers.map((s) => ({ s, K: TOWERS[s.kind]!, least: 4 })),
  ...plan.lows.map((s) => ({ s, K: LOWS[s.kind]!, least: 6 })),
];

describe('the river', () => {
  const { z, inner, outer, half } = RIVER;
  it.each([
    ['the middle of the ring', (inner + outer) / 2, z, SKIM_Y],
    ['the middle of the canal', -900, z, SKIM_Y],
    ['the bank', -900, z + half, WORLD.low],
    ['the island', inner - 1, z, WORLD.low],
    ['a street', 300, 0, WORLD.low],
  ])('lets a car down to its floor over %s', (_, x, at, floor) => {
    expect(floorAt(x, at, WORLD.low)).toBeCloseTo(floor);
    const p = new Vector3(x, -50, at);
    expect(withinWorld(p)).toBe(true);
    expect(p.toArray()).toEqual([x, expect.closeTo(floor), at]);
    expect(withinWorld(p.setY(200))).toBe(false); // free air is left alone
  });

  it('opens the road from the tower to its very edge, and nowhere else', () => {
    const k = new Kit();
    ground(k);
    const sheets = [...geometries(k).values()].map((g) => new Mesh(g));
    const edge = sheets.reduce((b, m) => b.expandByObject(m), new Box3()).min.x;
    expect(edge).toBeCloseTo(RIVER.end);
    const road = (x: number, at: number) =>
      new Raycaster(new Vector3(x, 50, at), new Vector3(0, -1, 0)).intersectObjects(sheets).length;
    expect(road((inner + outer) / 2, z), 'over the ring').toBe(0);
    for (const x of [-900, -6000, edge + 1]) {
      expect(road(x, z), `over the water at ${x}`).toBe(0);
      expect(road(x, z + half + RIVER.quay), `on the bank at ${x}`).toBe(1);
    }
    expect(road(300, 0)).toBe(1);
  });

  it('has nothing standing in it or on its quays', () => {
    const wet = buildings.filter(({ s, K }) => toRiver(s.x, s.z) < (Math.min(K.w, K.d) * s.sx) / 2);
    expect(wet.map(({ s }) => [s.x, s.z])).toEqual([]);
    expect(buildings.length).toBeGreaterThan(500);
  });
});

describe('the metro', () => {
  const { points, length } = NETWORK;

  it('is one closed way that never crosses itself', () => {
    const step = length / points.length;
    const near = Math.ceil(60 / step); // along the way: a bend is no crossing
    let least = Infinity;
    for (let i = 0; i < points.length; i += 4)
      for (let j = i + near; j < points.length; j += 4) {
        if (points.length - j + i < near) break; // round the end
        const d = Math.hypot(points[i]![0] - points[j]![0], points[i]![1] - points[j]![1]);
        if (d < least) least = d;
      }
    expect(least).toBeGreaterThan(10); // two beams of 14 m apart, and trains between
    points.forEach((p, i) => {
      const q = points[(i + 1) % points.length]!;
      expect(Math.hypot(p[0] - q[0], p[1] - q[1])).toBeLessThan(step * 1.5);
    });
  });

  it('stops at both sides of every platform, and in the hall', () => {
    expect(STOPS).toHaveLength(STATIONS.length * 2 + 2);
    expect(MIDDLES).toHaveLength(4);
    const at = { x: 0, z: 0, bend: 0 };
    for (const { x, z } of STATIONS) {
      const sides = STOPS.filter((s) => {
        place(s, at);
        return Math.hypot(at.x - x, at.z - z) < 8;
      });
      expect(sides, `${x} ${z}`).toHaveLength(2);
    }
  });

  it('keeps its trains apart, and each comes to where the one ahead was', () => {
    const long = (t: number) => STOPS.map((_, i) => trainAt(i, t) % length).sort((a, b) => a - b);
    for (let t = 0; t < HOLD + RUN; t += 0.5) {
      const s = long(t);
      const gaps = s.map((a, i) => (i ? a - s[i - 1]! : a + length - s.at(-1)!));
      expect(Math.min(...gaps), `at ${t} s`).toBeGreaterThan(60);
    }
    for (const i of [0, 9, STOPS.length - 1])
      expect(trainAt(i, HOLD + RUN) % length).toBeCloseTo(trainAt((i + 1) % STOPS.length, 0), 1);
  });

  it('has no building within reach of its beams', () => {
    const close = buildings.filter(
      ({ s, K, least }) => toBeams(s.x, s.z, s.turn, K.w * s.sx, K.d * s.sx) < least,
    );
    expect(close.map(({ s }) => [s.x, s.z])).toEqual([]);
  });
});

describe('the backdrop', () => {
  const sky = { dome: { renderOrder: 0 } } as unknown as Sky;
  const geometry = () => new Backdrop(sky).mesh.geometry;
  const g = geometry();
  const { position } = g.attributes;

  it('is the same on every build, and small', () => {
    expect(geometry().attributes.position!.array).toEqual(position!.array);
    expect(g.index!.count / 3).toBeLessThan(12_000);
    expect(position!.count).toBeLessThan(2 ** 16); // or its 16-bit indices would wrap
  });

  it('throws no shadow: it lies far outside the sun map', () => {
    // world-create.ts needs a graphics card, so its list is read
    const world = readFileSync('src/core/city/halcyon/world-create.ts', 'utf8');
    expect(/const hide[^=]*= \[([^\]]*)/.exec(world)?.[1]).toContain('backdrop.mesh');
  });

  it('has the dam in line with the canal, beyond its end', () => {
    // its water (face 3) is nowhere else
    const far = g.attributes.aFar!;
    const zs: number[] = [];
    for (let i = 0; i < position!.count; i++)
      if (far.getZ(i) === 3) {
        zs.push(position!.getZ(i));
        expect(position!.getX(i)).toBeLessThan(MIDDLE.x + RIVER.end * 0.9);
      }
    expect((Math.min(...zs) + Math.max(...zs)) / 2).toBeCloseTo(RIVER.z, -2);
  });
});

describe('glass and metal', () => {
  it.each(Object.entries(SKINS))('%s is made of surfaces that exist', (_, skin) => {
    for (const part of ['wall', 'pier', 'trim', 'spandrel', 'metal'] as const)
      expect(SURFACES, part).toHaveProperty(skin[part]);
    expect(GLAZES[glazeOf(skin)]).toHaveLength(4);
    const glass = SURFACES[skin.wall].glass || SURFACES[skin.spandrel].glass;
    expect(glazeOf(skin) > 1, 'a coating of its own, if it is glass').toBe(glass);
  });
});
