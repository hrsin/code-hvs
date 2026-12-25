import { DoubleSide, MeshBasicNodeMaterial, NormalBlending } from 'three/webgpu';
import { airAt } from '../../engine/air';
import { type N, T } from '../../engine/tsl';

const { Fn, max, positionWorld, vec4 } = T;

/** What shines on a panel, `light`, for the layer that is drawn at every pixel of the screen (engine/post.ts): laid over the glass in the city, with the same air in front of it. `seen` is 0 where it is hidden, or left to the glass. */
export function inkMaterial(light: N, seen: N): MeshBasicNodeMaterial {
  const m = new MeshBasicNodeMaterial({
    transparent: true,
    depthWrite: false,
    blending: NormalBlending,
    side: DoubleSide,
  });
  m.fog = false;
  m.premultipliedAlpha = true;
  const out = Fn(() => {
    const l = light.toVar();
    const air = airAt(positionWorld).toVar();
    const ink = max(l.x, max(l.y, l.z)).clamp(0, 1);
    const a = max(ink.mul(seen), 0.0008).toVar();
    return vec4(l.mul(air.a).add(air.rgb.mul(ink)).mul(seen).div(a), a);
  })().toVar();
  m.colorNode = out.rgb;
  m.opacityNode = out.a;
  return m;
}
