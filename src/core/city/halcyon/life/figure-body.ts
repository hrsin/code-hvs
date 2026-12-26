import type { BufferGeometry } from 'three/webgpu';
import { BOB, BODY, COAT, HAIR, HAT, HEAD, SKIN, SKIRT } from './bones';
import { skull, smooth } from './skull';

export type Line = readonly (readonly [number, number])[];

/** Coat, skirt, neck, head, hair and hat, near or far. */
export function headAndCoat(
  fine: boolean,
  add: (g: BufferGeometry, bone: number, cloth: number, x?: number, y?: number, z?: number) => void,
  turned: (p: Line, flat?: number, sides?: number) => BufferGeometry,
  ball: (x: number, y: number, z: number, a?: number, b?: number) => BufferGeometry,
): void {
  if (fine) {
    // coat: hem, waist, chest and sloping shoulders, with a collar that stands round the neck
    add(
      turned(
        [
          [0.01, 0.84],
          [0.176, 0.82],
          [0.183, 0.86],
          [0.176, 0.96],
          [0.156, 1.08],
          [0.174, 1.22],
          [0.197, 1.32],
          [0.205, 1.38],
          [0.186, 1.425],
          [0.13, 1.462],
          [0.085, 1.48],
          [0.05, 1.49],
        ],
        0.7,
        16,
      ),
      BODY,
      COAT,
    );
    add(
      turned(
        [
          [0.086, 1.45],
          [0.074, 1.5],
          [0.066, 1.522],
          [0.058, 1.515],
        ],
        0.96,
      ),
      BODY,
      COAT,
      0,
      0,
      0.012,
    );
    add(
      turned(
        [
          [0.23, 0.45],
          [0.24, 0.45],
          [0.226, 0.6],
          [0.206, 0.76],
          [0.182, 0.92],
        ],
        0.84,
        14,
      ),
      BODY,
      SKIRT,
    );
    add(
      turned([
        [0.05, 1.46],
        [0.047, 1.52],
        [0.05, 1.6],
      ]),
      BODY,
      SKIN,
      0,
      0,
      0.012,
    );
    add(skull(), HEAD, SKIN);
    // nose: bridge and tip; ears
    add(ball(0.0085, 0.028, 0.014), HEAD, SKIN, 0, 1.655, -0.09);
    add(ball(0.012, 0.0085, 0.0115), HEAD, SKIN, 0, 1.636, -0.1);
    for (const s of [-1, 1]) add(ball(0.007, 0.026, 0.015), HEAD, SKIN, s * 0.079, 1.66, 0.006);
    // short hair stops above the ears and higher over the brow; long hair falls to the collar round the face
    add(
      skull((y, front) => {
        const line = 1.655 + 0.065 * smooth(-0.1, 0.55, front);
        return 0.9 + 0.17 * smooth(line - 0.012, line + 0.012, y);
      }),
      HEAD,
      HAIR,
    );
    add(
      skull((y, front) => {
        const line =
          1.52 +
          0.2 * smooth(0.25, 0.62, front) +
          0.09 * smooth(1.6, 1.56, y) * smooth(-0.45, -0.2, front);
        return 0.86 + (0.3 + 0.1 * smooth(1.68, 1.56, y)) * smooth(line - 0.015, line + 0.015, y);
      }),
      HEAD,
      BOB,
      0,
      0,
      0.006,
    );
    // hat: a brim that turns up at its edge, a band, and a crown with a dent along the top
    add(
      turned(
        [
          [0.08, 1.722],
          [0.146, 1.716],
          [0.156, 1.725],
          [0.15, 1.727],
          [0.099, 1.733],
          [0.096, 1.765],
          [0.091, 1.815],
          [0.078, 1.842],
          [0.045, 1.834],
          [0.001, 1.828],
        ],
        1.2,
        16,
      ),
      HEAD,
      HAT,
    );
  } else {
    add(
      turned(
        [
          [0.19, 0.82],
          [0.15, 1.08],
          [0.19, 1.38],
          [0.06, 1.49],
        ],
        0.72,
      ),
      BODY,
      COAT,
    );
    add(
      turned(
        [
          [0.252, 0.44],
          [0.222, 0.68],
          [0.194, 0.9],
        ],
        0.86,
      ),
      BODY,
      SKIRT,
    );
    add(
      turned(
        [
          [0.05, 1.47],
          [0.085, 1.6],
          [0.085, 1.72],
          [0.001, 1.79],
        ],
        1.15,
      ),
      HEAD,
      SKIN,
    );
    add(
      turned(
        [
          [0.15, 1.715],
          [0.1, 1.74],
          [0.09, 1.84],
          [0.001, 1.85],
        ],
        1.15,
      ),
      HEAD,
      HAT,
    );
    add(
      turned(
        [
          [0.08, 1.63],
          [0.102, 1.7],
          [0.075, 1.79],
          [0.001, 1.82],
        ],
        1.1,
      ),
      HEAD,
      HAIR,
      0,
      0,
      0.022,
    );
    add(
      turned(
        [
          [0.1, 1.54],
          [0.108, 1.68],
          [0.08, 1.79],
          [0.001, 1.82],
        ],
        1.1,
      ),
      HEAD,
      BOB,
      0,
      0,
      0.026,
    );
  }
}
