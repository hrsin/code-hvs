import { type Object3D, Scene, Vector3 } from 'three/webgpu';
import type { N } from './tsl';

/** Things drawn at every pixel of the screen after the city has been scaled up: signs with words to read. They ask here what hides them. */
export interface Front {
  front: Object3D;
  dress(hidden: N): void;
  visible(eye: Vector3, ahead: Vector3): boolean;
}

/** Several such things as one layer, each shown only where it can be read. */
export function together(list: readonly Front[]): Front & { front: Scene } {
  const front = new Scene();
  for (const f of list) front.add(f.front);
  return {
    front,
    dress: (h) => list.forEach((f) => f.dress(h)),
    visible: (e, a) => {
      let any = false;
      for (const f of list) {
        const on = f.visible(e, a);
        f.front.visible = on;
        any ||= on;
      }
      return any;
    },
  };
}
