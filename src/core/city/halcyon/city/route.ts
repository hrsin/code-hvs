import type { Vector3 } from 'three/webgpu';
import type { Path } from '../camera/path';
import { makePose } from '../camera/path-types';

/** The points where the camera flies, about `step` metres apart. */
export function sample(paths: readonly Path[], step = 5): Vector3[] {
  const out: Vector3[] = [];
  const p = makePose();
  for (const q of paths) {
    const n = Math.max(2, Math.ceil(q.length / step) * 2);
    for (let i = 0; i <= n; i++) {
      q.at((i / n) * q.duration, p);
      if (!out.length || out[out.length - 1]!.distanceTo(p.pos) > step * 0.6) {
        out.push(p.pos.clone());
      }
    }
  }
  return out;
}
