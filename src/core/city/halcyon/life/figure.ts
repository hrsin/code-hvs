import {
  BufferAttribute,
  type BufferGeometry,
  LatheGeometry,
  SphereGeometry,
  Vector2,
} from 'three/webgpu';
import {
  BAG,
  BODY,
  BROLLY,
  COAT,
  DARK,
  ELBOW,
  FORE,
  HIP,
  KNEE,
  SHIN,
  SKIN,
  THIGH,
  TROUSER,
  UPPER,
} from './bones';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { type Line, headAndCoat } from './figure-body';

/** Legs, shoes, arms and hands. */
function limbs(
  fine: boolean,
  add: (g: BufferGeometry, bone: number, cloth: number, x?: number, y?: number, z?: number) => void,
  turned: (p: Line, flat?: number, sides?: number) => BufferGeometry,
  ball: (x: number, y: number, z: number, a?: number, b?: number) => BufferGeometry,
): void {
  for (const s of [-1, 1]) {
    const r = s < 0 ? 0 : 1;
    const arm = s * 0.196;
    add(
      turned([
        [0.06, KNEE - 0.02],
        [0.077, 0.7],
        [0.088, HIP],
      ]),
      THIGH + r,
      TROUSER,
      s * 0.086,
    );
    add(
      turned([
        [0.055, 0.055],
        [0.056, 0.3],
        [0.061, KNEE + 0.02],
      ]),
      SHIN + r,
      TROUSER,
      s * 0.086,
    );
    // shoe: a rounded toe in front of the ankle
    add(
      fine ? ball(0.045, 0.036, 0.12, 10, 6) : ball(0.047, 0.038, 0.112, 5, 3),
      SHIN + r,
      DARK,
      s * 0.088,
      0.036,
      -0.045,
    );
    add(
      turned(
        fine
          ? [
              [0.046, ELBOW - 0.02],
              [0.054, 1.27],
              [0.057, 1.35],
              [0.049, 1.395],
              [0.03, 1.42],
              [0.001, 1.428],
            ]
          : [
              [0.045, ELBOW - 0.02],
              [0.058, 1.3],
              [0.055, 1.4],
              [0.02, 1.45],
            ],
      ),
      UPPER + r,
      COAT,
      arm,
    );
    add(
      turned([
        [0.032, 0.895],
        [0.038, 0.9],
        [0.042, 1.02],
        [0.047, ELBOW + 0.02],
      ]),
      FORE + r,
      COAT,
      arm,
    );
    // a hand with the fingers together, a little curled, and its thumb to the front
    if (fine) {
      add(ball(0.018, 0.045, 0.036), FORE + r, SKIN, arm, 0.862, 0);
      add(ball(0.015, 0.038, 0.03), FORE + r, SKIN, arm - s * 0.006, 0.812, -0.004);
      add(ball(0.011, 0.03, 0.012, 6, 5), FORE + r, SKIN, arm - s * 0.012, 0.852, -0.036);
    }
  }
}

/** One walker facing -z. `fine` is the version seen from a few metres; the other is for street crowds seen from the air. */
export function figure(fine: boolean): BufferGeometry {
  const list: BufferGeometry[] = [];
  const n = fine ? 12 : 5;
  const add = (g: BufferGeometry, bone: number, cloth: number, x = 0, y = 0, z = 0): void => {
    g.translate(x, y, z);
    const c = g.attributes.position!.count;
    const a = new Float32Array(c * 2);
    for (let i = 0; i < c; i++) {
      a[i * 2] = bone;
      a[i * 2 + 1] = cloth;
    }
    g.setAttribute('aPart', new BufferAttribute(a, 2));
    g.deleteAttribute('uv');
    list.push(g);
  };
  const turned = (p: Line, flat = 1, sides = n): BufferGeometry =>
    new LatheGeometry(
      p.map((q) => new Vector2(...q)),
      sides,
    ).scale(1, 1, flat);
  const ball = (x: number, y: number, z: number, a = 8, b = 6): BufferGeometry =>
    new SphereGeometry(1, a, b).scale(x, y, z);
  headAndCoat(fine, add, turned, ball);
  limbs(fine, add, turned, ball);
  add(
    turned(
      [
        [0.001, 0.46],
        [0.13, 0.46],
        [0.12, 0.72],
        [0.02, 0.74],
        [0.018, 0.82],
      ],
      0.42,
      4,
    ),
    FORE + 1,
    BAG,
    0.205,
  );
  add(
    turned(
      [
        [0.011, 1.0],
        [0.011, 2.06],
      ],
      1,
      4,
    ),
    BODY,
    BROLLY,
    0.2,
    0,
    -0.16,
  );
  add(
    turned(
      [
        [0.56, 1.94],
        [0.42, 2.07],
        [0.2, 2.15],
        [0.001, 2.17],
      ],
      1,
      8,
    ),
    BODY,
    BROLLY,
    0.12,
    0,
    -0.1,
  );
  add(
    turned(
      [
        [0.001, 2.155],
        [0.2, 2.135],
        [0.42, 2.055],
        [0.56, 1.935],
      ],
      1,
      8,
    ),
    BODY,
    BROLLY,
    0.12,
    0,
    -0.1,
  );
  return mergeGeometries(list)!;
}
