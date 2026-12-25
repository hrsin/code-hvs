import { MeshStandardNodeMaterial } from 'three/webgpu';
import { type N, T } from '../engine/tsl';
import { inWorks, skyOpen, streetLight, U } from '../engine/air';
import { HAS } from './wardrobe';
import {
  BAG,
  BOB,
  BROLLY,
  COAT,
  ELBOW,
  FORE,
  HAIR,
  HAT,
  HIP,
  KNEE,
  NECK,
  SHIN,
  SHOULDER,
  SKIN,
  SKIRT,
  THIGH,
  TROUSER,
  UPPER,
} from './bones';
import { STRAY } from './walks';
import { cloth, face } from './looks';
import type { GlowGrid } from '../engine/glow';

const {
  attribute,
  vec3,
  sin,
  cos,
  floor,
  step,
  float,
  select,
  Fn,
  abs,
  max,
  fract,
  length,
  vec2,
  mix,
  min,
  positionGeometry,
  positionPrevious,
  varying,
  normalize,
  transformNormalToView,
  positionWorld,
} = T;

export function peopleMaterial(
  glow: GlowGrid,
  bin: { dispose(): void }[],
  fine: boolean,
): MeshStandardNodeMaterial {
  const m = new MeshStandardNodeMaterial();
  const part = attribute('aPart', 'vec2');
  const walk = attribute('aWalk', 'vec4');
  const way = attribute('aWay', 'vec4');
  const coat = attribute('aCoat', 'vec4');
  const legs = attribute('aLegs', 'vec4');
  const skin = attribute('aSkin', 'vec4');
  const turn = (p: N, y: N, a: N): N => {
    const q = p.sub(vec3(0, y, 0));
    const s = sin(a);
    const c = cos(a);
    return vec3(q.x, q.y.mul(c).sub(q.z.mul(s)).add(y), q.y.mul(s).add(q.z.mul(c)));
  };
  // skirts, hats, hair, bags and umbrellas are on every figure, folded away on those who go without
  const k = part.y;
  const has = (b: number): N => floor(legs.w.div(b)).mod(2);
  const rainy = step(0.3, U.rain.mul(inWorks(vec3(walk.x, 0, walk.y))));
  const short = fine ? float(1) : has(HAS.hat).add(has(HAS.bob)).lessThan(0.5).select(1, 0);
  const worn = select(
    k.equal(SKIRT),
    has(HAS.skirt),
    select(
      k.equal(HAT),
      has(HAS.hat),
      select(
        k.equal(HAIR),
        short,
        select(
          k.equal(BOB),
          has(HAS.bob),
          select(
            k.equal(BAG),
            has(HAS.bag),
            select(k.equal(BROLLY), has(HAS.brolly).mul(rainy), float(1)),
          ),
        ),
      ),
    ),
  );
  /** The figure at a moment: bones first, then height, heading and place along the way. `n` turns a normal the same way. */
  const pose = Fn(([p0, time, normal]: N[]) => {
    const bone = part.x;
    const odd = select(
      bone.equal(THIGH).or(bone.equal(SHIN)).or(bone.equal(UPPER)).or(bone.equal(FORE)),
      float(1),
      float(-1),
    );
    const going = step(0.01, abs(way.z));
    const ph = time.mul(abs(way.z).mul(4.3)).add(coat.w).toVar();
    const swing = sin(ph).mul(odd).toVar();
    const idle = sin(time.mul(0.7).add(coat.w)).toVar();
    const skirt = has(HAS.skirt).toVar();
    const leg = bone.greaterThan(0.5).and(bone.lessThan(4.5));
    const arm = bone.greaterThan(4.5).and(bone.lessThan(8.5));
    const low = bone.equal(SHIN).or(bone.equal(SHIN + 1));
    const fore = bone.greaterThan(6.5).and(bone.lessThan(8.5));
    const head = bone.greaterThan(8.5);
    // a knee is most bent as its leg passes under the body on the way forward; elbows only ever bend up in front. A skirt shortens the stride
    const hip = swing.mul(0.44).mul(going).mul(skirt.mul(-0.3).add(1));
    const side = select(odd.greaterThan(0), float(0), float(Math.PI));
    const knee = max(sin(ph.add(side).add(1.9)), 0)
      .mul(-0.9)
      .mul(going);
    const shoulder = select(
      going.greaterThan(0.5),
      swing.mul(-0.4),
      idle.mul(odd).mul(0.08).add(0.06),
    );
    const elbow = select(
      going.greaterThan(0.5),
      swing.mul(-0.16).add(0.34),
      sin(time.mul(1.9).add(coat.w.mul(3)))
        .mul(0.2)
        .add(step(0.62, fract(coat.w.mul(7.7).add(odd.mul(0.21)))).mul(1.15))
        .add(0.25),
    ).mul(has(HAS.bag).mul(step(odd, 0)).mul(-0.85).add(1));
    const at0 = (h: number): N => select(normal.greaterThan(0.5), float(0), float(h));
    const p = p0.toVar();
    p.assign(select(low, turn(p, at0(KNEE), knee), p));
    p.assign(select(leg, turn(p, at0(HIP), hip), p));
    p.assign(select(fore, turn(p, at0(ELBOW), elbow), p));
    p.assign(select(arm, turn(p, at0(SHOULDER), shoulder), p));
    // heads turn now and then to look at something, and nod a little
    const glance = sin(time.mul(0.37).add(coat.w.mul(5))).toVar();
    const look = glance
      .mul(glance)
      .mul(glance)
      .mul(select(going.greaterThan(0.5), 0.5, 0.75))
      .toVar();
    const hs = sin(look);
    const hc = cos(look);
    p.assign(
      select(
        head,
        turn(
          vec3(p.x.mul(hc).add(p.z.mul(hs)), p.y, p.z.mul(hc).sub(p.x.mul(hs))),
          at0(NECK),
          idle.mul(0.05).sub(0.02),
        ),
        p,
      ),
    );
    p.x.mulAssign(
      select(leg.or(normal.greaterThan(0.5)).or(head), float(1), skirt.mul(-0.09).add(1)),
    );
    // round the way: out along one side, a half turn, back along the other (`along` in walks.ts)
    const extra = floor(skin.w.div(10)).div(63);
    const d = walk.zw.sub(walk.xy);
    const L = max(length(d), 0.01).toVar();
    const r = max(way.w, 0.01);
    const half = L.add(r.mul(Math.PI));
    const s = fract(way.y.add(way.z.mul(time).div(half.mul(2))))
      .mul(half.mul(2))
      .toVar();
    const back = step(half, s).toVar();
    s.subAssign(back.mul(half));
    const sign = back.mul(-2).add(1);
    const dir = d.div(L).mul(sign).toVar();
    const out = vec2(dir.y.negate(), dir.x).toVar();
    const bend = max(s.sub(L), 0).div(r).toVar();
    const wide = r.add(extra.sub(0.5).mul(2 * STRAY));
    const at = mix(walk.xy, walk.zw, back)
      .add(dir.mul(min(s, L).add(wide.mul(sin(bend)))))
      .add(out.mul(wide.mul(cos(bend))));
    const facing = extra.mul(6.2832);
    const ahead = dir
      .mul(cos(bend))
      .sub(out.mul(sin(bend)))
      .mul(select(way.z.lessThan(0), float(-1), float(1)));
    const f = select(going.greaterThan(0.5), ahead, vec2(sin(facing), cos(facing))).toVar();
    const right = vec2(f.y.negate(), f.x);
    const tall = fract(skin.w.div(10)).mul(10);
    const q = vec3(right.x.mul(p.x).sub(f.x.mul(p.z)), p.y, right.y.mul(p.x).sub(f.y.mul(p.z)));
    const here = select(going.greaterThan(0.5), at, walk.xy);
    const bob = abs(cos(ph)).mul(0.032).mul(going).add(idle.mul(0.004));
    return select(
      normal.greaterThan(0.5),
      q,
      vec3(here.x, way.x.add(bob), here.y).add(
        q.mul(vec3(tall.sub(1).mul(0.5).add(1), tall, tall.sub(1).mul(0.5).add(1))),
      ),
    );
  });
  m.positionNode = Fn(() => {
    const p = positionGeometry.mul(select(worn.greaterThan(0.5), float(1), float(0))).toVar();
    positionPrevious.assign(pose(p, U.before, float(0)));
    return pose(p, U.time, float(0));
  })();
  const kind = floor(varying(part.y).add(0.5));
  const c = varying(coat.xyz);
  const l = varying(legs.xyz);
  const s = varying(skin.xyz);
  const own = varying(fract(coat.w.mul(vec3(1.37, 2.71, 3.93))));
  const at = varying(positionGeometry);
  // black and brown for most, some grey, a little auburn
  const hair = select(
    own.x.lessThan(0.55),
    vec3(0.016, 0.012, 0.01),
    select(
      own.x.lessThan(0.8),
      vec3(0.06, 0.03, 0.016),
      select(own.x.lessThan(0.93), vec3(0.2, 0.19, 0.18), vec3(0.13, 0.045, 0.018)),
    ),
  );
  const work = varying(has(HAS.overalls));
  const dressy = varying(has(HAS.skirt));
  const skinned = fine ? face(at, s, hair, dressy) : s;
  const dressed = fine ? cloth(at, c, own, work) : c;
  const hatted = fine
    ? mix(c.mul(0.6).add(0.012), l.mul(0.25), step(1.733, at.y).mul(step(at.y, 1.758)))
    : c.mul(0.6).add(0.012);
  const col = select(
    kind.equal(SKIN),
    skinned,
    select(
      kind.equal(COAT),
      dressed,
      select(
        kind.equal(SKIRT),
        c.mul(0.85),
        select(
          kind.equal(TROUSER),
          mix(l, s.mul(0.3).add(0.01), dressy),
          select(
            kind.equal(HAIR).or(kind.equal(BOB)),
            hair,
            select(
              kind.equal(HAT),
              hatted,
              select(
                kind.equal(BAG),
                vec3(0.17, 0.08, 0.035),
                select(kind.equal(BROLLY), c.mul(0.7).add(0.01), l.mul(0.5).add(0.012)),
              ),
            ),
          ),
        ),
      ),
    ),
  );
  const nw = normalize(varying(pose(attribute('normal', 'vec3'), U.time, float(1))));
  m.normalNode = transformNormalToView(nw);
  m.colorNode = col;
  m.roughnessNode = select(
    kind.equal(BROLLY),
    0.34,
    select(kind.equal(SKIN).or(kind.equal(HAIR)).or(kind.equal(BOB)), 0.62, 0.86),
  );
  m.metalnessNode = float(0);
  m.aoNode = skyOpen(positionWorld, nw).mul(mix(0.6, 1, at.y.div(1.7).clamp(0, 1)));
  m.emissiveNode = col.mul(glow.at(positionWorld, nw).add(streetLight(positionWorld, nw)));
  bin.push(m);
  return m;
}
