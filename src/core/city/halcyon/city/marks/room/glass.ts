import { AdditiveBlending, Group, Mesh, MeshBasicNodeMaterial, PlaneGeometry } from 'three/webgpu';
import { lightOnly, U } from '../../../engine/air';
import { T } from '../../../engine/tsl';

const { abs, uv, vec3, smoothstep, vec2 } = T;

/** What stands on the floor darkens it, and the picture lamp warms the wall: too soft and too small for the shadow map or the screen-space light to find. */
export function contactShade(bin: { dispose(): void }[], group: Group): void {
  const g = new PlaneGeometry(1, 1);
  const soft = (dark: boolean) => {
    const m = new MeshBasicNodeMaterial({
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
      ...(dark ? {} : { blending: AdditiveBlending }),
    });
    const q = abs(uv().sub(0.5)).mul(2);
    lightOnly(m);
    if (dark) {
      m.colorNode = vec3(0.004, 0.003, 0.004);
      m.opacityNode = smoothstep(1, 0.45, q.x)
        .mul(smoothstep(1, 0.45, q.y))
        .mul(0.72);
    } else {
      const p = uv().sub(vec2(0.5, 0.93));
      const fall = p.y.negate();
      m.colorNode = vec3(1, 0.6, 0.3)
        .mul(U.lamps.mul(0.9).add(0.1))
        .mul(
          smoothstep(0.02, 0.09, fall)
            .mul(smoothstep(0.93, 0.05, fall))
            .mul(smoothstep(fall.mul(0.42).add(0.16), 0.02, abs(p.x))),
        )
        .mul(0.34);
    }
    bin.push(m);
    return m;
  };
  const dark = soft(true);
  bin.push(g);
  for (const [x, z, w, d, turn] of [
    [2.7, -2.75, 4.2, 1.7, 0],
    [1.05, -1.25, 1.1, 1.1, 0],
    [-3.35, 2.85, 2.9, 3.4, 0],
    [-1.86, 3.95, 0.9, 0.8, 0],
    [-4.95, -1.3, 1.3, 5.2, 0],
    [-3.9, -3.4, 1.1, 1.1, 0],
    [-3.5, -4.0, 4.2, 1.0, 0],
  ] as const) {
    const q = new Mesh(g, dark);
    q.position.set(x, 0.026, z);
    q.rotation.set(-Math.PI / 2, 0, turn);
    q.scale.set(w, d, 1);
    q.renderOrder = 3;
    group.add(q);
  }
}
