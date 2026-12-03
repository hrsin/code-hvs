/**
 * The street far below the deck: a dark ground plane with glowing road lines and moving
 * vehicle light dots, all in one fogged shader. Mostly seen on the `notFound` waypoint and
 * under the LiDAR scan.
 */
import { Mesh, PlaneGeometry, ShaderMaterial, UniformsLib, UniformsUtils } from 'three';
import type { CityUniforms } from './cityMaterial';
import { NOISE, OUTPUT } from './glsl';
import { STREET_Y } from './layout';
import type { WorldContext, WorldPart } from './types';

export function createStreet(ctx: WorldContext, city: CityUniforms): WorldPart {
  const material = new ShaderMaterial({
    name: 'street',
    fog: true,
    uniforms: {
      ...UniformsUtils.clone(UniformsLib.fog),
      uWindow: city.uWindow,
      uNeon: city.uNeonA,
      uTime: city.uTime,
      uAnimate: city.uAnimate,
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorld;
      varying float vDist;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorld = wp.xyz;
        vec4 mv = viewMatrix * wp;
        vDist = -mv.z;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uWindow, uNeon, fogColor;
      uniform float uTime, uAnimate, fogDensity;
      varying vec3 vWorld;
      varying float vDist;
      ${NOISE}
      float line(float c, float period, float width) {
        float d = abs(fract(c / period + 0.5) - 0.5) * period;
        return smoothstep(width, 0.0, d);
      }
      void main() {
        vec2 p = vWorld.xz;
        vec3 col = vec3(0.012, 0.012, 0.016) * (0.7 + 0.3 * vnoise(p * 0.2));
        // Avenues along z (towards the horizon) and cross streets along x.
        float av = line(p.x + 11.0, 44.0, 0.35);
        float st = line(p.y + 8.0, 60.0, 0.3);
        col += uWindow * (av + st) * 0.35;
        // Vehicle lights: dots running along the avenues, both directions.
        float lane = floor((p.x + 11.0) / 44.0 + 0.5);
        float dir = mod(lane, 2.0) * 2.0 - 1.0;
        float car = step(0.86, fract(p.y * 0.035 + dir * uTime * 0.5 * uAnimate + hash11(lane) * 9.0));
        col += mix(uWindow, uNeon, step(0.0, dir)) * car * av * 1.6;
        gl_FragColor = vec4(col, 1.0);
        ${OUTPUT}
        float fogF = 1.0 - exp(-fogDensity * fogDensity * vDist * vDist);
        gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, fogF);
      }
    `,
  });
  const ground = new Mesh(new PlaneGeometry(2400, 1600).rotateX(-Math.PI / 2), material);
  ground.name = 'street';
  ground.position.set(0, STREET_Y, -500);
  ground.updateMatrix();
  ground.matrixAutoUpdate = false;
  ctx.root.add(ground);
  return {};
}
