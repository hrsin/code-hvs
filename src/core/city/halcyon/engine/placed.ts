import type { NodeMaterial } from 'three/webgpu';
import { U } from './air';
import { T, type N } from './tsl';
const {
  Fn,
  attribute,
  float,
  int,
  renderGroup,
  uniformArray,
  normalLocal,
  positionGeometry,
  positionPrevious,
  vec3,
} = T;
/** One switch per city sector: 1 folds away its plain silhouettes while the detailed versions are showing. Entry 0 is always off. */
export const FOLDED: number[] = Array(720).fill(0);
const folded = uniformArray(FOLDED, 'float').setGroup(renderGroup);
/**
 * Lets a material draw many copies from the attributes aPlace (x, z, cosine, sine) and aSize (width, height, sector).
 * three.js's InstancedMesh describes its shader afresh for every mesh, about 25 ms each; with plain attributes a thousand meshes share one description.
 */
export function placed<M extends NodeMaterial>(m: M, sway?: (p: N, time: N) => N): M {
  m.positionNode = Fn(() => {
    const at = attribute('aPlace', 'vec4');
    const size = attribute('aSize', 'vec3');
    const show = float(1).sub(folded.element(int(size.z.add(0.5))));
    const p = positionGeometry.mul(vec3(size.x, size.y, size.x)).mul(show);
    const n = normalLocal.div(vec3(size.x, size.y, size.x)).toVar();
    normalLocal.assign(
      vec3(n.x.mul(at.z).add(n.z.mul(at.w)), n.y, n.z.mul(at.z).sub(n.x.mul(at.w))).normalize(),
    );
    const w = vec3(
      p.x.mul(at.z).add(p.z.mul(at.w)).add(at.x),
      p.y,
      p.z.mul(at.z).sub(p.x.mul(at.w)).add(at.y),
    ).toVar();
    positionPrevious.assign(sway ? w.add(sway(w, U.before)) : w);
    return sway ? w.add(sway(w, U.time)) : w;
  })();
  return m;
}
