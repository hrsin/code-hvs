import {
  CanvasTexture,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  MeshStandardNodeMaterial,
  PlaneGeometry,
  SRGBColorSpace,
} from 'three/webgpu';
import { T } from '../../engine/tsl';
import { skyOpen, streetLight, U } from '../../engine/air';
import { CELLS, posters } from './art';
const {
  Fn,
  attribute,
  varying,
  vec2,
  vec3,
  float,
  floor,
  mod,
  texture,
  uv,
  positionGeometry,
  positionPrevious,
  positionWorld,
  transformNormalToView,
  sin,
  cos,
  smoothstep,
} = T;
/** A poster: middle, which way it faces, size, which picture (0 to 7), and how strongly its lamps light it. */
export interface Poster {
  x: number;
  y: number;
  z: number;
  turn: number;
  w: number;
  h: number;
  art: number;
  lit: number;
}
/** Every poster in the city as one draw. */
export class Boards {
  readonly mesh: Mesh;
  private bin: { dispose(): void }[];
  constructor(list: readonly Poster[]) {
    const t = new CanvasTexture(posters());
    t.colorSpace = SRGBColorSpace;
    t.anisotropy = 8;
    const g = new InstancedBufferGeometry();
    const p = new PlaneGeometry(1, 1);
    g.index = p.index;
    for (const [k, a] of Object.entries(p.attributes)) g.setAttribute(k, a);
    g.instanceCount = list.length;
    g.setAttribute(
      'aAt',
      new InstancedBufferAttribute(
        new Float32Array(list.flatMap((b) => [b.x, b.y, b.z, b.turn])),
        4,
      ),
    );
    g.setAttribute(
      'aFit',
      new InstancedBufferAttribute(
        new Float32Array(list.flatMap((b) => [b.w, b.h, b.art, b.lit])),
        4,
      ),
    );
    const m = new MeshStandardNodeMaterial();
    const at = attribute('aAt', 'vec4');
    const fit = attribute('aFit', 'vec4');
    const c = cos(at.w);
    const s = sin(at.w);
    m.positionNode = Fn(() => {
      const x = positionGeometry.x.mul(fit.x);
      const p = vec3(x.mul(c), positionGeometry.y.mul(fit.y), x.mul(s).negate())
        .add(at.xyz)
        .toVar();
      positionPrevious.assign(p);
      return p;
    })();
    const n = varying(vec3(s, 0, c));
    const seen = varying(fit.zw);
    const cell = seen.x;
    const q = uv();
    const art = texture(
      t,
      vec2(
        mod(cell, CELLS[0]).add(q.x).div(CELLS[0]),
        float(1).sub(floor(cell.div(CELLS[0])).add(1).sub(q.y).div(CELLS[1])),
      ),
    ).rgb;
    // strip lamps along the lower edge throw their light up the sheet
    const wash = smoothstep(1.25, 0, q.y).mul(0.62).add(0.3).mul(seen.y).mul(U.lamps);
    m.normalNode = transformNormalToView(n);
    m.colorNode = art.mul(0.72);
    m.roughnessNode = float(0.7);
    m.aoNode = skyOpen(positionWorld, n);
    m.emissiveNode = art.mul(vec3(1, 0.86, 0.66).mul(wash).add(streetLight(positionWorld, n)));
    this.mesh = new Mesh(g, m);
    this.mesh.frustumCulled = false;
    this.mesh.receiveShadow = true;
    this.bin = [t, g, p, m];
  }
  dispose(): void {
    this.bin.forEach((b) => b.dispose());
    this.mesh.removeFromParent();
  }
}
