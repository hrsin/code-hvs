import * as THREE from 'three';
import { GLSL_COMMON, GLSL_OUTPUT, shared } from '../shared';
import { SITES } from '../layout';
import type { Part } from '../types';

// Procedural night sky: violet zenith, smog lit magenta from below by the city, a band of amber
// dust on the horizon (strongest under the near moon), and stars where the smog thins.
const skyVert = /* glsl */ `
varying vec3 vDir;
void main(){
  vDir = normalize((modelMatrix * vec4(position, 0.0)).xyz);
  vec4 p = projectionMatrix * viewMatrix * vec4((modelMatrix * vec4(position, 1.0)).xyz, 1.0);
  gl_Position = p.xyww; // always at the far plane
}
`;
const skyFrag = /* glsl */ `
${GLSL_COMMON}
uniform vec3 uMoonDir;
varying vec3 vDir;
// Day: a clear blue zenith over a pale, dusty horizon, with broken cloud drifting across, lit from the sun's side.
vec3 daySky(vec3 d){
  float y = max(d.y, 0.0);
  vec3 c = mix(vec3(0.16, 0.37, 0.62), vec3(0.035, 0.13, 0.36), smoothstep(0.08, 0.85, y));
  vec3 air = airColor(d, smoothstep(0.35, 0.0, abs(d.y)));
  vec2 cp = d.xz / (y + 0.16) * 0.85 + vec2(uTime * 0.006, uTime * 0.003);
  vec2 warp = vec2(fbm(cp * 0.9 + 3.1), fbm(cp * 0.9 + 8.7));
  float f = fbm(cp * 1.25 + warp * 0.9);
  float cl = smoothstep(0.50, 0.74, f);
  float lee = fbm(cp * 1.25 + warp * 0.9 + uSunDir.xz * 0.22); // thicker toward the sun: this side is in shade
  vec3 cloud = mix(vec3(0.50, 0.56, 0.66), vec3(1.12, 1.06, 0.98), smoothstep(0.16, -0.12, lee - f + 0.04));
  c = mix(c, cloud, cl * smoothstep(0.03, 0.22, y) * 0.9);
  c = mix(c, air, exp(-y * 10.0));
  float s = max(dot(d, uSunDir), 0.0);
  c += uSunCol * (pow(s, 900.0) * 5.0 + pow(s, 60.0) * 0.22) * (1.0 - 0.8 * cl);
  return c;
}
void main(){
  vec3 d = normalize(vDir);
  float y = d.y;
  vec3 zenith = vec3(0.006, 0.004, 0.016);
  vec3 mid = vec3(0.020, 0.013, 0.042);
  vec3 col = mix(mid, zenith, smoothstep(0.0, 0.55, y));
  // smog clouds lit from below by the city
  vec2 cp = d.xz / max(y + 0.12, 0.05);
  float cl = fbm(cp * 1.4 + vec2(uTime * 0.004, uTime * 0.002));
  float clouds = smoothstep(0.35, 0.85, cl) * smoothstep(0.85, 0.05, y);
  col += vec3(0.048, 0.022, 0.052) * clouds * (0.45 + 0.55 * smoothstep(0.4, 0.0, y));
  // amber dust band, strongest under the near moon
  float toward = pow(max(dot(normalize(vec2(d.x, d.z)), normalize(uMoonDir.xz)), 0.0), 3.0);
  float band = exp(-pow(max(y + 0.01, 0.0) / (0.05 + 0.06 * toward), 1.4));
  col += vec3(0.042, 0.0103, 0.006) * band * (0.9 + 2.6 * toward);
  // stars through gaps in the smog
  // Round points on a roughly equal-angle grid (azimuth scaled by cos(elevation)), one candidate
  // per cell: random position, size (very small or small), base brightness and twinkle rate.
  float elev = asin(clamp(y, -1.0, 1.0));
  vec2 q = vec2(atan(d.z, d.x) * cos(elev), elev) * 240.0;
  vec2 cell = floor(q);
  float h = hash12(cell);
  if (h > 0.9925) {
    vec2 c = 0.25 + 0.5 * vec2(hash12(cell + 17.1), hash12(cell + 41.7));
    float hs = hash12(cell + 7.3);
    float tw = 0.5 + 0.5 * sin(uTime * (0.5 + 1.8 * hash12(cell + 3.9)) + h * 400.0);
    float r = mix(0.09, 0.24, hs * hs) * (0.85 + 0.15 * tw);
    float dist = length(fract(q) - c);
    float aa = fwidth(dist);
    float core = smoothstep(r + aa, r - aa, dist);
    float halo = exp(-dist * dist / (r * r * 6.0)) * 0.25;
    float bright = mix(0.25, 1.0, hash12(cell + 9.2)) * (0.3 + 0.7 * tw);
    float st = (core + halo) * bright * smoothstep(0.12, 0.5, y) * (1.0 - clouds);
    col += mix(vec3(0.75, 0.82, 1.0), vec3(1.0, 0.9, 0.8), hs) * st;
  }
  if (uDay > 0.001) {
    float k = smoothstep(0.0, 1.0, uDay);
    col = mix(col, daySky(d), k);
    // sunrise: a band of orange along the horizon halfway through the turn
    col += vec3(0.95, 0.34, 0.10) * exp(-max(y, 0.0) * 7.0) * 4.0 * k * (1.0 - k) * 0.5;
  }
  gl_FragColor = vec4(col, 1.0);
  ${GLSL_OUTPUT}
}
`;

// Moons: procedural cratered spheres lit by one distant sun (so both show the same phase),
// with the dark side faintly lit by the city's glow, and washed toward the sky by the haze
// between us and them: the far moon gets more haze, so it reads cooler, flatter and fainter.
const moonVert = /* glsl */ `
varying vec3 vN;
varying vec3 vWN;
varying vec3 vWP;
varying vec3 vSunObj;
uniform vec3 uMoonSun;
void main(){
  vN = normalize(position);
  vSunObj = normalize(transpose(mat3(modelMatrix)) * uMoonSun); // sun in object space (no scale)
  vWN = normalize(mat3(modelMatrix) * normal);
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWP = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;
const moonFrag = /* glsl */ `
${GLSL_COMMON}
uniform vec3 uMoonSun;
uniform vec3 uTint;
uniform vec3 uTint2;
uniform vec3 uHazeColor;
uniform float uHaze;
uniform float uGain;
uniform float uSeed;
// Its look, fixed when compiled: as a uniform, all six looks stay in the program and it takes 6 s to build, not 0.6.
const float uStyle = MOON_STYLE; // 0 ice (Europa), 1 volcanic (Io), 2 hazy (Titan), 3 dark cratered (Callisto), 4 grooved (Ganymede), 5 frosted (Triton)
uniform vec3 uAtmo;   // thin atmosphere at the limb
varying vec3 vN;
varying vec3 vWN;
varying vec3 vWP;
varying vec3 vSunObj;

float h31(vec3 p){ p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
vec3 h33(vec3 p){ return vec3(h31(p), h31(p + 17.7), h31(p + 41.3)); }
float n3(vec3 p){
  vec3 i = floor(p); vec3 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h31(i), h31(i + vec3(1,0,0)), f.x), mix(h31(i + vec3(0,1,0)), h31(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(h31(i + vec3(0,0,1)), h31(i + vec3(1,0,1)), f.x), mix(h31(i + vec3(0,1,1)), h31(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float fbm3(vec3 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++){ s += a * n3(p); p = p * 2.03 + 1.7; a *= 0.5; } return s; }
// Craters: one per cell at most, random size. Returns height (bowl + raised rim) in x,
// and fresh-ejecta brightness in y.
vec2 craters(vec3 p, float density){
  vec3 c = floor(p);
  vec2 acc = vec2(0.0);
  for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) for (int z = -1; z <= 1; z++) {
    vec3 cell = c + vec3(x, y, z);
    vec3 r = h33(cell + uSeed);
    if (r.z > density) continue;
    vec3 o = cell + 0.15 + 0.7 * h33(cell + 9.1);
    float rad = mix(0.1, 0.55, r.x * r.x * r.x);
    float d = length(p - o) / rad;
    if (d > 1.6) continue;
    float bowl = (smoothstep(0.0, 1.0, d) - 1.0) * 0.45 * step(d, 1.0);
    float rim = exp(-pow((d - 1.0) / 0.25, 2.0)) * 0.22 * (0.6 + 0.8 * r.y);
    acc.x += (bowl + rim) * rad;
    acc.y += r.y > 0.82 ? smoothstep(1.6, 1.0, d) * 0.5 : 0.0;
  }
  return acc;
}
float lineae(vec3 q){
  // Long fracture bands: thin iso-lines of smooth noise at three scales, like an ice shell
  // cracked by tides.
  // Each band: a sharp core plus a soft stained margin; widths vary along the band.
  float v1 = abs(n3(q * 0.9) - 0.5);
  float v2 = abs(n3(q * 2.1 + 5.0) - 0.5);
  float v3 = abs(n3(q * 5.5 + 9.0) - 0.5);
  float w = 0.6 + 0.8 * n3(q * 3.0 + 2.0);
  float l1 = (1.0 - smoothstep(0.0, 0.007 * w, v1)) + (1.0 - smoothstep(0.0, 0.05 * w, v1)) * 0.35;
  float l2 = (1.0 - smoothstep(0.0, 0.006 * w, v2)) * 0.7 + (1.0 - smoothstep(0.0, 0.035, v2)) * 0.2;
  float l3 = (1.0 - smoothstep(0.0, 0.008, v3)) * 0.3;
  return clamp(max(l1, max(l2, l3)), 0.0, 1.0);
}
float heightAt(vec3 n){
  if (uStyle < 0.5) return fbm3(n * 10.0) * 0.06 - lineae(n * 2.0 + uSeed) * 0.04;
  if (uStyle < 1.5) return craters(n * 6.0, 0.18).x * 0.5 + fbm3(n * 12.0) * 0.08;
  if (uStyle < 3.5) return craters(n * 9.0, 0.5).x * 0.6 + fbm3(n * 12.0) * 0.05;
  if (uStyle < 4.5) return craters(n * 7.0, 0.25).x * 0.4 + fbm3(n * 10.0) * 0.05;
  return fbm3(n * 16.0) * 0.06;
}
void main(){
  vec3 n = normalize(vN);
  vec3 surf;
  float albedo;
  if (uStyle < 0.5) {
    // Ice moon: pale blue-white shell crossed by rust-red lineae, darker "chaos" patches
    // where the crust has broken up and refrozen, and almost no craters.
    float lines = lineae(n * 2.0 + uSeed);
    float chaos = smoothstep(0.55, 0.7, fbm3(n * 3.0 + uSeed * 2.0));
    float frost = fbm3(n * 9.0);
    surf = mix(uTint, uTint2, clamp(lines * 0.85 + chaos * 0.45, 0.0, 1.0));
    albedo = mix(0.9, 0.55, chaos) * (0.8 + 0.3 * frost) * (1.0 - 0.3 * lines);
  } else if (uStyle > 1.5) {
    if (uStyle < 2.5) {
      // Titan: the surface is hidden under thick orange haze. Only soft latitude bands, a darker
      // polar hood and the ghost of dark dune seas show through.
      float lat = n.y;
      float bands = 0.5 + 0.5 * sin(lat * 7.0 + fbm3(n * 1.5 + uSeed) * 1.4);
      float seas = smoothstep(0.5, 0.66, fbm3(n * 1.7 + uSeed));
      surf = mix(uTint, uTint2, bands * 0.3 + seas * 0.22);
      surf *= 1.0 - 0.3 * smoothstep(0.55, 0.95, lat);
      albedo = 0.82 - 0.12 * seas;
    } else if (uStyle < 3.5) {
      // Callisto: dark, ancient, saturated with small bright craters.
      vec2 cS = craters(n * 9.0, 0.5);
      vec2 cF = craters(n * 22.0, 0.55);
      surf = mix(uTint, uTint2, fbm3(n * 3.0 + uSeed));
      albedo = 0.32 + (cS.y + cF.y) * 0.9 + max(cS.x, 0.0) * 1.5;
    } else if (uStyle < 4.5) {
      // Ganymede: pale grooved terrain (about two thirds of the surface) around dark brown,
      // heavily cratered regions; groove sets run in different directions region to region;
      // young craters are bright, with faint ray splashes; frosty poles.
      float reg = fbm3(n * 1.3 + uSeed);
      float bright = smoothstep(0.41, 0.5, reg);
      vec3 gd = normalize(vec3(sin(reg * 9.0), 0.35 * cos(reg * 7.0), cos(reg * 9.0)));
      float gw = fbm3(n * 6.0) * 6.0;
      float grooves = 0.5 + 0.5 * sin(dot(n, gd) * 90.0 + gw);
      grooves = 0.55 * grooves + 0.45 * (0.5 + 0.5 * sin(dot(n, gd.zxy) * 55.0 + gw * 1.3));
      vec2 cr = craters(n * 7.0, 0.25);
      float rays = smoothstep(0.75, 0.95, n3(n * 30.0)) * smoothstep(0.6, 1.0, fbm3(n * 2.5 + 7.0));
      surf = mix(uTint2, uTint, bright);
      surf = mix(surf, uTint, rays * 0.5);
      albedo = mix(0.34 + 0.08 * fbm3(n * 9.0), 0.74 + 0.08 * (grooves - 0.5), bright);
      albedo += max(cr.x, 0.0) * 0.9 + cr.y * 0.3 + rays * 0.25;
      albedo += smoothstep(0.72, 0.95, abs(n.y)) * 0.25;
    } else {
      // Triton: pinkish frost over "cantaloupe" dimpled terrain, dark wind streaks on the cap.
      vec3 c = n * 14.0;
      vec3 f = fract(c) - 0.5;
      float dimple = smoothstep(0.2, 0.5, length(f + (h33(floor(c)) - 0.5) * 0.4));
      float cap = smoothstep(-0.2, -0.5, n.y);
      float streak = step(0.8, n3(vec3(n.x * 30.0, n.y * 3.0, n.z * 30.0))) * cap;
      surf = mix(uTint, uTint2, cap * 0.6 + (1.0 - dimple) * 0.25);
      albedo = 0.75 - 0.2 * (1.0 - dimple) - 0.35 * streak;
    }
  } else {
    // Volcanic moon: sulphur plains in yellows and oranges, black calderas ringed by pale
    // fresh deposits, swirled by warped noise.
    vec3 w = n * 1.6 + uSeed + 0.5 * vec3(fbm3(n * 2.0 + 1.0), fbm3(n * 2.0 + 4.0), fbm3(n * 2.0 + 8.0));
    float plains = fbm3(w * 1.5);
    vec2 sp = craters(n * 6.0, 0.18);
    // calderas: small, ragged (noise-eroded) dark pits; deposits: faint uneven fans around them
    float rag = fbm3(n * 40.0);
    float caldera = smoothstep(-0.05, -0.12, sp.x + (rag - 0.5) * 0.08);
    float deposit = smoothstep(0.0, 0.04, sp.x) * smoothstep(0.35, 0.75, fbm3(n * 18.0 + 3.0));
    float flows = smoothstep(0.58, 0.72, fbm3(w * 3.0 + 6.0)); // dark lava flows
    surf = mix(uTint, uTint2, smoothstep(0.35, 0.7, plains));
    surf = mix(surf, vec3(0.42, 0.2, 0.1), flows * 0.6);
    surf = mix(surf, vec3(0.95, 0.9, 0.7), deposit * 0.3);
    surf = mix(surf, vec3(0.14, 0.06, 0.04), caldera * 0.85);
    albedo = 0.78 * (0.7 + 0.5 * fbm3(n * 14.0));
  }
  // Relief: bend the normal by the height field's slope (finite differences in object space).
  vec3 t1 = normalize(cross(n, abs(n.y) < 0.9 ? vec3(0, 1, 0) : vec3(1, 0, 0)));
  vec3 t2 = cross(n, t1);
  float e = 0.004;
  float h0 = heightAt(n);
  float hx = heightAt(normalize(n + t1 * e));
  float hy = heightAt(normalize(n + t2 * e));
  vec3 bn = uStyle > 1.5 && uStyle < 2.5 ? n : normalize(n - (t1 * (hx - h0) + t2 * (hy - h0)) / e * 0.025);
  vec3 wn = normalize(vWN);
  vec3 L = normalize(vSunObj);
  float ndl = dot(bn, L);
  // Regolith scatters back toward the light: flatter than Lambert, soft terminator.
  float lit = pow(max(ndl, 0.0), uStyle < 0.5 ? 0.9 : 0.65) * smoothstep(-0.08, 0.12, dot(n, L));
  // A thick atmosphere scatters light past the terminator: a wide, soft day/night edge.
  if (uStyle > 1.5 && uStyle < 2.5) lit = smoothstep(-0.3, 0.55, dot(n, L)) * (0.75 + 0.25 * max(dot(n, L), 0.0));
  vec3 col = surf * pow(albedo, 1.35) * lit * 1.1;
  col += vec3(0.05, 0.02, 0.05) * albedo * (1.0 - lit) * (1.0 - uDay); // city glow on the night side
  // The smog is in front of the moon, so the moon's light is added over the sky (the night
  // side shows sky, not a black disc). Haze flattens contrast and softens the limb.
  vec3 V = normalize(cameraPosition - vWP);
  float rim = 1.0 - max(dot(wn, V), 0.0);
  col = col * (1.0 - uHaze) * smoothstep(1.0, 0.85, rim) + uHazeColor * uHaze * lit;
  // A thin coloured atmosphere: a bright crescent hugging the sunlit limb.
  col += uAtmo * pow(rim, 5.0) * smoothstep(-0.2, 0.4, dot(n, L)) * 1.6;
  // by day the moons stay up, pale against the blue
  gl_FragColor = vec4(mix(col * uGain, col * vec3(0.42, 0.44, 0.46), uDay), 1.0);
  ${GLSL_OUTPUT}
}
`;
// A thin dusty ring: banded by radius, lit faintly, added over the sky. Drawn after the moon,
// whose depth hides the half that passes behind it.
const ringVert = /* glsl */ `
varying vec3 vP;
void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`;
const ringFrag = /* glsl */ `
${GLSL_COMMON}
uniform float uInner; uniform float uOuter; uniform vec3 uColor;
varying vec3 vP;
void main(){
  float t = (length(vP.xy) - uInner) / (uOuter - uInner);
  float bands = 0.55 + 0.45 * sin(t * 70.0 + 3.0 * sin(t * 13.0));
  float gaps = smoothstep(0.02, 0.06, abs(t - 0.62)); // one clear division
  float a = smoothstep(0.0, 0.08, t) * smoothstep(1.0, 0.8, t) * bands * gaps * (0.6 + 0.4 * hash11(floor(t * 160.0)));
  gl_FragColor = vec4(uColor * a * (1.0 - 0.5 * uDay), 1.0);
  ${GLSL_OUTPUT}
}
`;
// Soft glow around a moon, always facing the camera. The disc's edge is at r = 1/3.
const glowVert = /* glsl */ `
varying vec2 vUv;
void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`;
const glowFrag = /* glsl */ `
${GLSL_COMMON}
uniform vec3 uColor;
uniform float uGain;
uniform vec3 uHaze;   // a thin detached haze layer just above the limb (Titan)
varying vec2 vUv;
void main(){
  float r = length(vUv * 2.0 - 1.0);
  float out1 = max(r - 0.333, 0.0);
  float g = exp(-out1 * 30.0) * 0.4 + exp(-out1 * 6.0) * 0.08;
  // The glow is scattered light in front of the moon, so it carries on (softer) across the disc.
  g *= smoothstep(1.0, 0.75, r) * mix(0.55, 1.0, smoothstep(0.30, 0.34, r));
  vec3 c = uColor * g * uGain + uHaze * exp(-pow((r - 0.343) / 0.005, 2.0));
  gl_FragColor = vec4(c * (1.0 - uDay), 1.0);
  ${GLSL_OUTPUT}
}
`;

export interface SkyPart extends Part {
  moon: THREE.Object3D;
}

export function createSky(): SkyPart {
  const group = new THREE.Group();
  group.name = 'sky';
  const moonPos = new THREE.Vector3(SITES.moon.x, SITES.moon.y, SITES.moon.z);

  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(1, 48, 24),
    new THREE.ShaderMaterial({
      name: 'sky',
      vertexShader: skyVert,
      fragmentShader: skyFrag,
      uniforms: { ...shared, uMoonDir: { value: moonPos.clone().normalize() } },
      side: THREE.BackSide,
      depthWrite: false,
    }),
  );
  dome.scale.setScalar(6000);
  dome.renderOrder = -10;
  dome.frustumCulled = false;
  group.add(dome);

  // Two moons, both outside the fog on purpose (they handle their own haze). The near one is
  // an ice moon; the far one, a ringed volcanic moon, sits much farther back, so it is smaller
  // and hazier and slides against the near one as the camera travels. Both are far beyond the
  // city (6–10 km), so they barely shift while the camera moves through the streets.
  const nightSun = new THREE.Vector3(0.78, 0.22, 0.58).normalize();
  const sunDir = nightSun.clone();
  const makeMoon = (
    pos: THREE.Vector3,
    R: number,
    o: {
      style: number;
      atmo: string;
      hazeLayer?: string;
      tint: string;
      tint2: string;
      haze: string;
      hazeK: number;
      gain: number;
      glow: string;
      glowGain: number;
      seed: number;
      tilt: number;
    },
  ) => {
    const g = new THREE.Group();
    g.position.copy(pos);
    const body = new THREE.Mesh(
      new THREE.SphereGeometry(R, 96, 48),
      new THREE.ShaderMaterial({
        name: 'moon',
        vertexShader: moonVert,
        fragmentShader: moonFrag,
        defines: { MOON_STYLE: o.style.toFixed(1) },
        uniforms: {
          ...shared,
          uMoonSun: { value: sunDir },
          uTint: { value: new THREE.Color(o.tint) },
          uTint2: { value: new THREE.Color(o.tint2) },
          uHazeColor: { value: new THREE.Color(o.haze) },
          uHaze: { value: o.hazeK },
          uGain: { value: o.gain },
          uSeed: { value: o.seed },
          uAtmo: { value: new THREE.Color(o.atmo) },
        },
        transparent: true,
        blending: THREE.AdditiveBlending,
        // Writes depth so the far side of a ring is hidden behind the body.
        depthWrite: true,
      }),
    );
    body.rotation.set(o.tilt, o.seed, 0);
    body.renderOrder = -8;
    g.add(body);
    const glow = new THREE.Mesh(
      new THREE.PlaneGeometry(R * 6, R * 6),
      new THREE.ShaderMaterial({
        name: 'moonGlow',
        vertexShader: glowVert,
        fragmentShader: glowFrag,
        uniforms: {
          ...shared,
          uColor: { value: new THREE.Color(o.glow) },
          uGain: { value: o.glowGain },
          uHaze: { value: new THREE.Color(o.hazeLayer ?? '#000000') },
        },
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    glow.renderOrder = -9;
    g.add(glow);
    group.add(g);
    return { g, glow };
  };
  // Near: Ganymede-like: dark old terrain cut by broad pale grooved bands, frosty poles.
  // (Other looks, after real moons: style 0 Europa-like ice, 1 Io-like volcanic, 2 Titan-like
  // haze, 3 Callisto-like dark cratered, 5 Triton-like frost.)
  const near = makeMoon(moonPos, 600, {
    style: 4,
    atmo: '#8fb4d8',
    tint: '#e0d9cb',
    tint2: '#4e3e2e',
    haze: '#2a2040',
    hazeK: 0.08,
    gain: 0.62,
    glow: '#c8d6e8',
    glowGain: 0.08,
    seed: 3.1,
    tilt: 0.25,
  });
  near.g.name = 'moon';
  const far = makeMoon(new THREE.Vector3(SITES.farMoon.x, SITES.farMoon.y, SITES.farMoon.z), 260, {
    // Far: Europa-like: smooth blue-white ice crossed by rust-red fractures, with a faint ring.
    style: 0,
    atmo: '#7fd4e8',
    tint: '#e4eef2',
    tint2: '#a0452e',
    haze: '#2a2048',
    hazeK: 0.22,
    gain: 0.6,
    glow: '#cfe6ff',
    glowGain: 0.12,
    seed: 11.7,
    tilt: -0.3,
  });
  far.g.name = 'far-moon';
  {
    const R = 260;
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(R * 1.45, R * 2.3, 160, 1),
      new THREE.ShaderMaterial({
        name: 'moonRing',
        vertexShader: ringVert,
        fragmentShader: ringFrag,
        uniforms: {
          ...shared,
          uInner: { value: R * 1.45 },
          uOuter: { value: R * 2.3 },
          uColor: { value: new THREE.Color(0.2, 0.24, 0.3) },
        },
        side: THREE.DoubleSide,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    ring.rotation.set(-Math.PI / 2 + 0.28, 0.35, 0);
    ring.renderOrder = -7;
    far.g.add(ring);
  }

  return {
    object: group,
    moon: near.g,
    day(d) {
      sunDir.copy(nightSun).lerp(shared.uSunDir.value, d).normalize();
    },
    update({ camera }) {
      dome.position.copy(camera.position);
      near.glow.quaternion.copy(camera.quaternion);
      far.glow.quaternion.copy(camera.quaternion);
    },
  };
}
