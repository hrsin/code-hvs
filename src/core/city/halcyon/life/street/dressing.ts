import { BundleGroup, Mesh } from 'three/webgpu';
import type { Emitter } from '../../engine/glow';
import { type Lift, Lifts } from './lifts';
import { buildSigns, type Neon, type SignSpec } from '../signs';
import { Boards, type Poster } from './boards';
import type { Mats } from '../../city/block';
import { areaAt, type Kind, LOWS, type Spot, TOWERS } from '../../city/plan';
import type { Gaps } from '../../city/clearance';
import type { Rng } from '../../engine/rng';
import { Kit } from '../../city/kit';
import { geometries } from '../../city/kit-geometry';
import { type Cloth, Cloths } from './cloth';
import { flats } from '../../city/lows';
import { hotel, warehouse } from '../../city/lows3';
import { BRIDGES } from '../crowds';
import { DYES, NAMES, WORKS } from './sign-names';
import { LAMP_0, LAMP_GAP } from '../../city/street';
import { billboard, flag, line } from './roof-things';

/** What the city hangs out: neon, posters on roofs, flags, street banners and washing. All placed where the visit can see it, and well clear of the way the camera flies. */
export class Dressing {
  readonly group = new BundleGroup();
  emitters: Emitter[] = [];
  lifts!: Lifts;
  /** Every neon sign, to be struck. */
  neon: Neon[] = [];
  private bin: { dispose(): void }[] = [];
  /** What was placed, for the checks. */
  placed!: { boards: Poster[]; signs: SignSpec[]; cloths: number };
  /** Hangs everything up, stopping often so that the page can answer. */
  *build(
    m: Mats,
    signs: readonly SignSpec[],
    city: { towers: readonly Spot[]; lows: readonly Spot[] },
    gap: Gaps,
    rng: Rng,
    most = Infinity,
  ): Generator<void> {
    const k = new Kit();
    const boards: Poster[] = [];
    const cloth: Cloth[] = [];
    const more: SignSpec[] = [];
    const rides: Lift[] = [];
    let next = 0;
    let art = 0;
    for (const s of city.towers) this.sign(s, TOWERS[s.kind]!, gap, rng, more, () => next++);
    for (const s of city.towers) this.lift(k, s, TOWERS[s.kind]!, gap, rng, rides);
    for (const s of city.lows) {
      const K = LOWS[s.kind]!;
      const away = gap.flat(s.x, s.z);
      const y = K.h * s.sy;
      if (away > 330 || Math.abs(s.x) < 40) continue;
      if (away < 90 && y > 40) this.sign(s, K, gap, rng, more, () => next++);
      if (K.f !== flats && K.f !== hotel && K.f !== warehouse) continue; // the others have domes, vaults or gardens on top
      const roll = rng.next();
      if (roll < 0.42 && away < 260) billboard(k, s, y, gap, boards, () => art++);
      else if (roll < 0.72) {
        flag(k, cloth, s.x + rng.range(-6, 6), y, s.z + rng.range(-6, 6), rng, 8, gap);
      } else if (s.x < -110) line(k, cloth, s.x, y, s.z, s.turn, rng);
    }
    yield;
    for (const b of BRIDGES) {
      for (const e of [-1, 1]) {
        for (const x of [-30, -15, 15, 30]) {
          flag(k, cloth, x, b.y + 1.2, b.z + e * (b.w / 2 - 0.2), rng, 5.4, gap);
        }
        for (const x of [-17, 0, 17]) {
          const [a, c] = DYES[Math.abs(x) % 4]!;
          cloth.push({
            kind: 'banner',
            at: [x, b.y - 1.5, b.z + e * (b.w / 2 + 0.7)],
            turn: 0,
            w: 4.2,
            h: 11.5,
            a,
            b: c,
          });
        }
      }
    }
    // a pair of street banners on every lamp of the middle stretch
    for (let i = -28; i < 62; i++) {
      for (const e of [-1, 1]) {
        const z = LAMP_0 + i * LAMP_GAP;
        const [a, c] = DYES[(i + 40) % 4]!;
        k.box('darkSteel', e * 40.35, 4.95, z, 1.3, 0.05, 0.05, {}, '');
        cloth.push({ kind: 'banner', at: [e * 40.45, 4.95, z], turn: 0, w: 0.85, h: 2.2, a, b: c });
      }
    }
    line(k, cloth, -84, 94.4, 84, 0, rng);
    line(k, cloth, -84, 94.4, 87.5, 0.06, rng);
    // fewer signs: the ones the visitor passes closest to stay
    if (more.length > most) {
      const far = (s: SignSpec): number => gap.full(s.x, s.y, s.z);
      more.sort((a, b) => far(a) - far(b)).length = most;
    }
    this.placed = { boards, signs: more, cloths: cloth.length };
    yield;
    const neon = yield* buildSigns([...signs, ...more], m.solid, most < Infinity);
    const sheets = new Boards(boards);
    yield;
    const flags = new Cloths(cloth);
    this.lifts = new Lifts(rides);
    this.emitters = neon.emitters;
    this.neon = neon.signs;
    this.bin.push(neon, sheets, flags, this.lifts);
    this.group.add(neon.group, sheets.mesh, flags.mesh, this.lifts.mesh);
    yield;
    for (const [b, g] of geometries(k)) {
      const q = new Mesh(g, m[b]);
      q.frustumCulled = false;
      q.receiveShadow = true;
      q.castShadow = b !== 'lamp';
      this.group.add(q);
      this.bin.push(g);
    }
  }

  /** The side of a building that faces where the camera comes from: its outward direction, and the distance to the wall. */
  private side(s: Spot, K: Kind, gap: Gaps): { nx: number; nz: number; wall: number } {
    const eye = gap.before(s.x, s.z);
    const c = Math.cos(s.turn);
    const q = Math.sin(s.turn);
    const dx = eye.x - s.x;
    const dz = eye.z - s.z;
    let best = -1e9;
    let out = { nx: 1, nz: 0, wall: 0 };
    // canyon fronts take only the canyon side, or a sign would hang in the gap between two towers
    for (const [nx, nz, half] of [
      [c, -q, K.w],
      [-c, q, K.w],
      [q, c, K.d],
      [-q, -c, K.d],
    ] as const) {
      const d = Math.abs(s.x) < 130 ? -Math.sign(s.x) * nx * 1000 : dx * nx + dz * nz;
      if (d > best) {
        best = d;
        out = { nx, nz, wall: (half * s.sx) / 2 };
      }
    }
    return out;
  }
  private sign(s: Spot, K: Kind, gap: Gaps, rng: Rng, out: SignSpec[], next: () => number): void {
    const canyon = Math.abs(s.x) < 130;
    const works = areaAt(s.x, s.z, 0.5) === 'works';
    if (
      s.z < -1480 ||
      s.z > 1180 ||
      gap.flat(s.x, s.z) > (canyon ? 110 : works ? 190 : 150) ||
      !rng.chance(canyon ? 0.52 : works ? 0.9 : 0.24)
    ) {
      return;
    }
    const f = this.side(s, K, gap);
    const list = works ? WORKS : NAMES;
    const used = (t: string): boolean =>
      out.some((o) => o.text === t && Math.hypot(o.x - s.x, o.z - s.z) < 420);
    let pick = list[next() % list.length]!;
    for (let i = 0; i < list.length && used(pick[0]); i++) pick = list[next() % list.length]!;
    const [text, colour] = pick;
    const size = rng.range(2.4, 4);
    const tall = text.length * size * 1.27;
    const top = K.h * s.sy * 0.42;
    const y = Math.max(tall / 2 + 13, Math.min(top - tall / 2, rng.range(28, 92)));
    const r = f.wall + size * 0.75 + 2.1;
    const x = s.x + f.nx * r;
    const z = s.z + f.nz * r;
    if (y + tall / 2 > K.h * s.sy * 0.62) return;
    for (const h of [-0.5, 0, 0.5]) if (gap.full(x, y + h * tall, z) < 15) return;
    out.push({
      text,
      size,
      colour,
      vertical: true,
      x,
      y,
      z,
      turn: Math.atan2(-f.nz, f.nx),
      ...(rng.chance(0.3) ? { flicker: rng.range(0.1, 1) } : {}),
    });
  }
  /** Rails for a glass lift, on the lower shaft of a tower where the wall is still plumb. */
  private lift(k: Kit, s: Spot, K: Kind, gap: Gaps, rng: Rng, out: Lift[]): void {
    const away = gap.flat(s.x, s.z);
    if (away > 240 || out.length >= 90 || !rng.chance(0.6)) return;
    const f = this.side(s, K, gap);
    const high = K.h * s.sy * 0.44;
    const u = (rng.chance(0.5) ? 1 : -1) * f.wall * 0.62;
    const r = f.wall + 1.5;
    const x = s.x + f.nx * r - f.nz * u;
    const z = s.z + f.nz * r + f.nx * u;
    const turn = Math.atan2(f.nx, f.nz);
    if (high < 50) return;
    for (const h of [0.2, 0.5, 0.8, 1]) if (gap.full(x, h * high, z) < 12) return;
    const back = k.at(x, 0, z, turn);
    for (const e of [-1.05, 1.05]) k.box('bronze', e, 0, -1.0, 0.2, high + 2, 0.24, {});
    for (let y = 8; y < high; y += 11) k.box('bronze', 0, y, -1.15, 2.3, 0.2, 0.7, {}, '');
    k.box('bronze', 0, high + 2, -0.4, 3, 1.4, 2.2, {}, '');
    back();
    out.push({ x, z, turn, low: 2, high, phase: rng.next() });
  }
  dispose(): void {
    this.bin.forEach((b) => b.dispose());
    this.group.removeFromParent();
  }
}
