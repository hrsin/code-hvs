/**
 * The farthest layer and the air between layers:
 * - a horizon band: an open cylinder segment painted with a procedural skyline silhouette and
 *   pin-prick windows (Brief §7.3 "far layers are flat cards with fog"), one draw;
 * - haze sheets: additive vertical planes of drifting amber dust between the depth layers
 *   (the Blade Runner / Dune smoke), one instanced draw.
 */
import {
  AdditiveBlending,
  Color,
  CylinderGeometry,
  DoubleSide,
  InstancedMesh,
  Matrix4,
  Mesh,
  PlaneGeometry,
  Quaternion,
  ShaderMaterial,
  Vector3,
} from 'three';
import type { SceneTheme } from '../types';
import type { CityUniforms } from './cityMaterial';
import { INSTANCED_POSITION, NOISE, OUTPUT } from './glsl';
import { STREET_Y } from './layout';
import type { WorldContext, WorldPart } from './types';

const BAND = { radius: 1050, height: 320 } as const;

const HAZE: ReadonlyArray<[x: number, z: number, w: number, h: number]> = [
  [-120, -95, 260, 70],
  [140, -130, 300, 90],
  [-40, -190, 420, 120],
  [200, -260, 380, 140],
  [-260, -300, 420, 150],
  [40, -420, 700, 200],
];

export function createHorizon(ctx: WorldContext, city: CityUniforms): WorldPart {
  const bandMat = new ShaderMaterial({
    name: 'horizon-band',
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    fog: false,
    uniforms: { uWindow: city.uWindow, uHaze: city.uHaze, uFog: { value: new Color() } },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uWindow, uHaze, uFog;
      varying vec2 vUv;
      ${NOISE}
      void main() {
        float a = vUv.x * 900.0;           // horizontal "metres" around the band
        float cell = floor(a / 6.0);
        float h = 0.12 + 0.28 * pow(hash11(cell), 2.2) + 0.1 * vnoise(vec2(a * 0.01, 0.0));
        h += step(0.985, hash11(cell + 7.0)) * 0.3 * (1.0 - fract(a / 6.0) * 0.8); // rare spikes
        if (vUv.y > h) discard;
        vec2 w = vec2(a / 1.2, vUv.y * 160.0);
        float win = step(0.93, hash21(floor(w))) * step(0.3, fract(w.x)) * step(0.3, fract(w.y));
        float depth = smoothstep(0.0, h, vUv.y);
        vec3 col = mix(uHaze * 0.9, uFog * 1.3, depth) + uWindow * win * 0.35;
        gl_FragColor = vec4(col, 1.0);
        ${OUTPUT}
      }
    `,
  });
  const band = new Mesh(
    new CylinderGeometry(
      BAND.radius,
      BAND.radius,
      BAND.height,
      96,
      1,
      true,
      Math.PI * 0.6,
      Math.PI * 0.8,
    ),
    bandMat,
  );
  band.name = 'horizon-band';
  band.position.set(0, STREET_Y + BAND.height / 2, 0);
  band.renderOrder = -3;
  band.updateMatrix();
  band.matrixAutoUpdate = false;
  ctx.root.add(band);

  const hazeUniforms = { uHaze: city.uHaze, uTime: city.uTime, uAmount: { value: 0.3 } };
  const haze = new InstancedMesh(
    new PlaneGeometry(1, 1).translate(0, 0.5, 0),
    new ShaderMaterial({
      name: 'haze',
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      fog: false,
      uniforms: hazeUniforms,
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        varying float vI;
        void main() {
          ${INSTANCED_POSITION}
          vUv = uv;
          vI = float(gl_InstanceID);
          gl_Position = projectionMatrix * modelViewMatrix * localPosition;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uHaze;
        uniform float uTime, uAmount;
        varying vec2 vUv;
        varying float vI;
        ${NOISE}
        void main() {
          vec2 p = vUv * vec2(4.0, 1.5) + vec2(uTime * 0.015 + vI * 3.7, -uTime * 0.01);
          float n = vnoise(p) * 0.6 + vnoise(p * 2.3) * 0.4;
          float a = n * pow(1.0 - vUv.y, 1.6) * smoothstep(0.0, 0.2, vUv.x) * smoothstep(1.0, 0.8, vUv.x);
          gl_FragColor = vec4(uHaze * a * uAmount, a);
          ${OUTPUT}
        }
      `,
    }),
    HAZE.length,
  );
  haze.name = 'haze';
  const m = new Matrix4();
  HAZE.forEach(([x, z, w, h], i) =>
    haze.setMatrixAt(
      i,
      m.compose(new Vector3(x, STREET_Y, z), new Quaternion(), new Vector3(w, h, 1)),
    ),
  );
  haze.instanceMatrix.needsUpdate = true;
  haze.computeBoundingSphere();
  haze.matrixAutoUpdate = false;
  ctx.root.add(haze);

  const applyTheme = (t: SceneTheme) => {
    bandMat.uniforms.uFog!.value.set(t.fog.color);
    hazeUniforms.uAmount.value = 0.25 + t.haze.strength * 0.4;
  };
  applyTheme(ctx.theme);
  return { applyTheme };
}
