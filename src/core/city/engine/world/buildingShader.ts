import * as THREE from 'three';
import { GLSL_COMMON, GLSL_OUTPUT, shared, COLORS } from '../shared';
import { SITES } from '../layout';

// One material draws every tower in the city (a single instanced draw call). Windows, floor
// slabs, storefronts and neon edge trims are all computed from the fragment's position on the
// facade in metres, so nothing is textured and nothing repeats visibly.
//
// aInfo: x = seed, y = lit ratio, z = style + 4 * edgeColour, w = tier base height.
// aCrown: x = top shape (0 flat, 1 slanted, 2 pointed), y = crown height in metres,
//         z = slant direction (0..3) or the pointed top's taper (0 = needle point).

// The models (kit.ts) use the same fragment shader with MODEL defined. They carry no textures: each triangle knows
// the wall it belongs to, so windows still land in whole bays and stop short of every corner, on any shape.
// aFace = metres along the wall, its width, its bottom, its top; aKind = what the surface is (KIND, build-models.mjs).
// Buildings are drawn in one batch, their aInfo in the batch's colour; the studio tower is a mesh of its own.
const modelVertex = /* glsl */ `
#include <batching_pars_vertex>
attribute vec4 aFace;
attribute float aKind;
uniform vec4 uInfo;
varying vec3 vL;
varying vec3 vN;
varying vec3 vW;
varying vec4 vInfo;
varying vec3 vSize;
varying vec4 vFace;
varying float vKind;
void main(){
  mat4 M = modelMatrix;
  vInfo = uInfo;
  #ifdef USE_BATCHING
    float id = getIndirectIndex(gl_DrawID);
    M = modelMatrix * getBatchingMatrix(id);
    #ifdef USE_BATCHING_COLOR
      vInfo = getBatchingColor(id);
    #endif
  #endif
  vec3 s = vec3(length(M[0].xyz), length(M[1].xyz), length(M[2].xyz));
  vN = normalize(mat3(M) * (normal / (s * s)));
  vec4 w = M * vec4(position, 1.);
  vW = w.xyz;
  vL = vW;
  vSize = s;
  // stretch along the wall: flat walls know their direction, curved ones take the average
  vec2 t = vec2(-normal.z, normal.x);
  float tl = length(t);
  float us = aKind > 1.5 && aKind < 2.5 || tl < 1e-3 ? (s.x + s.z) * .5 : length(t / tl * s.xz);
  vFace = vec4(aFace.xy * us, aFace.zw * s.y);
  vKind = aKind;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;

const vertex = /* glsl */ `
attribute vec4 aInfo;
attribute vec4 aCrown;
varying float vCrown;
varying float vSlant;
varying vec3 vL;
varying vec3 vN;
varying vec3 vW;
varying vec4 vInfo;
varying vec3 vSize;
void main(){
  vec3 s = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
  vSize = s;
  // The box has a middle row of vertices (heightSegments 2). Crowned towers move that row to
  // the shoulder and reshape the top row: tilted for a slanted roof, pulled in to a point (or
  // a small flat cap) for a pointed one. Windows follow, since they come from vL.
  vec3 p = position;
  vec3 nrm = normal;
  vCrown = 0.;
  vSlant = 0.;
  float ch = min(aCrown.y, s.y * 0.6);
  if (aCrown.x > 0.5 && ch > 0.5) {
    bool top = p.y > 0.99;
    if (p.y > 0.3 && !top) p.y = 1.0 - ch / s.y;
    if (aCrown.x < 1.5) {
      vSlant = 1.;
      if (top) {
        float dir = aCrown.z;
        float sgn = mod(dir, 2.) < 0.5 ? 1. : -1.;
        float c = dir < 1.5 ? p.x : p.z;
        p.y = 1.0 - (ch / s.y) * (c * sgn + 0.5);
        if (normal.y > 0.5) {
          float k = sgn * ch / (dir < 1.5 ? s.x : s.z);
          nrm = normalize(dir < 1.5 ? vec3(k, 1., 0.) : vec3(0., 1., k));
        }
      }
    } else if (top) {
      p.xz *= aCrown.z;
      vCrown = 1.;
    }
  }
  vL = p * s;
  vN = nrm;
  vec4 w = modelMatrix * instanceMatrix * vec4(p, 1.0);
  vW = w.xyz;
  vInfo = aInfo;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;

const fragment = /* glsl */ `
${GLSL_COMMON}
#ifdef MODEL
#define NEON_MIN_HALF 6.5
#define NEON_MIN_HEIGHT 14.
#else
#define NEON_MIN_HALF 0.
#define NEON_MIN_HEIGHT 0.
#endif
uniform vec3 uMoonDir;
uniform vec3 uWin0; uniform vec3 uWin1; uniform vec3 uWin2;
uniform vec3 uGlowA; uniform vec3 uGlowB;
uniform vec3 uEdge1; uniform vec3 uEdge2; uniform vec3 uEdge3; uniform vec3 uEdge4;
uniform float uWindowGain;
uniform samplerCube uEnvCube;
uniform samplerCube uEnvDay;
// Photo-scanned cladding: two sets (precast panels, cast concrete), tiled at real-world size.
uniform sampler2D uFacA; uniform sampler2D uFacAn; uniform sampler2D uFacAr; uniform vec3 uFacAInfo; // size, 1/lum, -
uniform sampler2D uFacB; uniform sampler2D uFacBn; uniform sampler2D uFacBr; uniform vec3 uFacBInfo;
uniform float uGlassRefl;
// Rooftop gas flares: xyz position, w strength. They light the walls around them, flickering.
uniform vec4 uFlare[6];
varying vec3 vL; varying vec3 vN; varying vec3 vW; varying vec4 vInfo; varying vec3 vSize;
#ifdef MODEL
varying vec4 vFace; varying float vKind;
#else
varying float vCrown; varying float vSlant;
#endif
uniform vec2 uFloor; // glass floors: storey height, and where the first one starts

vec3 edgeColor(float e){ return e < 1.5 ? uEdge1 : e < 2.5 ? uEdge2 : e < 3.5 ? uEdge3 : uEdge4; }

// The city in the glass: its night and day captures, crossfaded.
vec3 envAt(vec3 r){
  if (uDay < .001) return textureCube(uEnvCube, r).rgb;
  vec3 dayC = textureCube(uEnvDay, r).rgb;
  return uDay > .999 ? dayC : mix(textureCube(uEnvCube, r).rgb, dayC, uDay);
}

#ifdef MODEL
// The wall behind the experience board (landmarks.ts): kept plain, so nothing shines through the text.
float behindBoard(vec3 p, vec3 n){
  return n.x < -.2 && p.x < 46. && abs(p.y - 150.) < 31. && abs(p.z - (${SITES.monolith.z.toFixed(1)})) < 27. ? 1. : 0.;
}
#endif

vec3 flareLight(vec3 p, vec3 n){
  vec3 acc = vec3(0.);
  for (int i = 0; i < 6; i++) {
    vec4 f = uFlare[i];
    if (f.w <= 0.) continue;
    vec3 d = f.xyz - p;
    float dist2 = dot(d, d);
    float facing = max(dot(n, d * inversesqrt(dist2 + 1e-4)), 0.) * 0.8 + 0.2;
    float flick = 0.7 + 0.3 * noise2(vec2(uTime * 7. + float(i) * 13.1, float(i)));
    acc += vec3(1.0, 0.45, 0.12) * f.w * flick * facing / (1. + dist2 / 900.);
  }
  return acc;
}

void main(){
  vec3 n = normalize(vN);
  // Integer part of the seed picks a special facade: 1 studio-tower glass floors, 2 black mirror glass.
  float mode = floor(vInfo.x + 1e-4);
  float seed = fract(vInfo.x);
  float style = mod(vInfo.z, 4.);
  float edge = floor(vInfo.z / 4. + 0.01);
  // Near-black cladding: wet basalt, oil-stained steel, dark concrete, burnt bronze. Walls are
  // read by what they reflect and what lights them, not by their own colour.
  float pal = hash11(seed * 53.7);
  vec3 concrete = pal < 0.3 ? vec3(0.020, 0.019, 0.018) : pal < 0.55 ? vec3(0.014, 0.016, 0.020) : pal < 0.8 ? vec3(0.010, 0.011, 0.014) : vec3(0.022, 0.017, 0.013);
  concrete *= 0.8 + 0.4 * hash11(seed * 91.);
  // By day the same towers show their own colours: concrete, slate panels, dark steel, clay, rust and teal.
  float palD = hash11(seed * 23.9);
  vec3 skin = palD < 0.2 ? vec3(0.31, 0.30, 0.29) : palD < 0.44 ? vec3(0.13, 0.17, 0.205) : palD < 0.66 ? vec3(0.062, 0.072, 0.088) : palD < 0.8 ? vec3(0.21, 0.165, 0.125) : palD < 0.9 ? vec3(0.19, 0.085, 0.055) : vec3(0.07, 0.15, 0.155);
  skin *= 0.85 + 0.3 * hash11(seed * 91.);
  if (mode > 1.5) { concrete = vec3(.006, .0065, .008); skin = vec3(.008, .009, .012); } // black all over
  // lamps that were on at night are mostly lost in daylight
  float winGain = uWindowGain * (1. - 0.72 * uDay);
  vec3 L = daylight(vW, n);
  // Facade type per tower: 0 office grid, 1 slit ribbons, 2 vertical light slots, 3 mostly blank
  // with clusters of lit rooms, 4 deep vertical fins.
  float kh = hash11(seed * 71.3);
  float kind = kh < 0.14 ? 0. : kh < 0.38 ? 1. : kh < 0.56 ? 2. : kh < 0.78 ? 3. : 4.;
  float up = exp(-max(vW.y, 0.) / 30.);
  // Neon spill from the street: one saturated colour per patch (a cyan/magenta *mix* reads as grey haze).
  float gsel = smoothstep(0.42, 0.58, noise2(vW.xz * 0.02 + seed * 10.));
  vec3 streetGlow = mix(uGlowA, uGlowB, gsel) * up * up * 0.09 * uNeon * (1. - uDay);
  vec3 col;
  #ifdef MODEL
    float mk = floor(vKind + .5);
    const float vCrown = 0.;
    bool isCrown = mk < .5;
    bool isRoof = mk > 2.5 && mk < 3.5 && n.y > 0.;
    bool isUnder = mk > 2.5 && mk < 3.5 && n.y <= 0.;
    if (mk > 3.5 && mk < 4.5) mode = 1.;
  #else
    const float mk = 1.;
    bool isCrown = vCrown > 0.0005 || (vSlant > 0.5 && n.y > 0.5);
    bool isRoof = n.y > 0.5;
    bool isUnder = n.y < -0.5;
  #endif

  if (mk > 4.5 && mk < 5.5) {
    // a light strip: the tower's own neon
    col = edgeColor(max(edge, 1.)) * 2.6 * uNeon;
  } else if (isCrown) {
    // Crown: dark glass and metal panels (facet normal from screen derivatives), reflecting the
    // city, ribbed every floor, with a faint glow at a pointed top's tip.
    vec3 cr = cross(dFdx(vW), dFdy(vW));
    vec3 fn = dot(cr, cr) > 1e-16 ? normalize(cr) : n; // slivers have no facet of their own
    vec3 V = normalize(cameraPosition - vW);
    if (dot(fn, V) < 0.) fn = -fn;
    float F = 0.04 + 0.96 * pow(1. - max(dot(fn, V), 0.), 5.);
    vec3 env = envAt(reflect(-V, fn));
    float rib = smoothstep(0.9, 0.96, fract(vW.y / 3.6));
    #ifdef MODEL
      rib = 0.; // pipes, ledges and plant: bare metal, rounded where the model is
      fn = dot(n, V) < 0. ? -n : n;
      F = 0.04 + 0.96 * pow(1. - max(dot(fn, V), 0.), 5.);
      env = envAt(reflect(-V, fn));
    #endif
    col = concrete * 0.7 + env * F * uGlassRefl * 0.85 + uWin1 * rib * 0.035 * winGain;
    if (uDay > .001) col += (skin * .55 * daylight(vW, fn) * (1. - .35 * rib) + env * .12) * uDay;
    #ifndef MODEL
      col *= 0.85 + 0.3 * hash11(floor(vW.y / 3.6) + seed * 13.);
    #endif
    col += (edge > 0.5 ? edgeColor(edge) : uWin0) * pow(vCrown, 8.) * 0.5 * uNeon;
  } else if (isRoof) {
    float g = noise2(vW.xz * 0.35);
    col = concrete * (0.5 + 0.5 * g) + vec3(0.004, 0.005, 0.010);
    #ifndef MODEL
      vec2 e2 = vSize.xz * 0.5 - abs(vL.xz);
      col += (1. - smoothstep(0.35, 0.6, min(e2.x, e2.y))) * 0.012;
    #endif
    col += flareLight(vW, n) * 0.08 * (1. - uDay);
    col += skin * (.55 + .35 * g) * L;
  } else if (isUnder) {
    col = concrete * 0.4 + skin * .6 * L;
  } else {
    bool sideX = abs(n.x) > 0.5;
    float uc = sideX ? vL.z : vL.x;
    float halfW = (sideX ? vSize.z : vSize.x) * 0.5;
    float u = uc * (sideX ? sign(n.x) : -sign(n.z)) + halfW;
    float y = vL.y + vInfo.w;
    float yTop = vSize.y + vInfo.w;
    float yBase = vInfo.w;
    #ifdef MODEL
      u = vFace.x;
      halfW = vFace.y * .5;
      y = vW.y;
      yBase = vFace.z;
      yTop = vFace.w;
    #endif
    float face = sideX ? (n.x > 0. ? 1. : 2.) : (n.z > 0. ? 3. : 4.);
    float shopBand = 0.;
    if (mode > 0.5) {
      // Special facades skip the generic wall shading entirely (it is costly when one fills the screen).
      vec3 Vg = normalize(cameraPosition - vW);
      float Fg = 0.04 + 0.96 * pow(1. - max(dot(Vg, n), 0.), 5.);
      vec3 envG = envAt(reflect(-Vg, n));
      float FH = uFloor.x;
      float fy = fract((y - uFloor.y) / FH);
      float fl = floor((y - uFloor.y) / FH);
      if (mode < 1.5) {
        // Studio tower: every floor is floor-to-ceiling glass between slim mullions, onto open,
        // empty rooms (like the studio itself): a lit ceiling, a pale floor, a far wall.
        float bayW = 3.0;
        float bu = fract(u / bayW);
        float dm = min(bu, 1. - bu) * bayW;
        float mull = 1. - smoothstep(0.05, 0.09, dm);
        float slab = 1. - smoothstep(0.1, 0.13, fy);
        float bay = floor(u / bayW);
        float on = step(0.5, hash12(vec2(floor(bay / 3.), fl + seed * 31. + face)));
        vec3 tu = abs(n.x) > 0.5 ? vec3(0., 0., sign(n.x)) : vec3(-sign(n.z), 0., 0.);
        vec3 rd = -Vg;
        vec3 d = vec3(dot(rd, tu), rd.y, max(dot(rd, -n), 0.05));
        vec3 p0 = vec3(bu * bayW, fy * FH, 0.);
        float depth = 9.;
        float ty = d.y > 0. ? (FH - p0.y) / d.y : -p0.y / min(d.y, -1e-4);
        float tz = depth / d.z;
        float t = min(ty, tz);
        vec3 hp = p0 + d * t;
        float shade;
        if (t == tz) shade = 0.3;
        else if (d.y > 0.) { float lamp = 1. - smoothstep(0.03, 0.06, abs(fract(hp.z / 3.) - 0.5)); shade = 0.12 + 3.5 * lamp; } // linear strip lights, like the studio
        else shade = 0.16;
        shade *= 1. - 0.4 * hp.z / depth;
        vec3 room = vec3(0.92, 0.9, 0.86) * shade * 0.2 * on * winGain + vec3(0.006, 0.007, 0.01);
        #ifdef MODEL
          room *= 1.9; // the studio tower is the one the story ends in: its floors burn brighter
        #endif
        vec3 glassC = room * (1. - Fg) + envG * min(Fg, 0.3) * 0.22;
        vec3 frame = vec3(0.012, 0.012, 0.014) + envG * 0.04 + vec3(.30, .31, .33) * L;
        glassC += envG * mix(.18, .6, Fg) * vec3(.8, .92, 1.) * uDay;
        col = mix(glassC, frame, max(mull, slab));
      } else {
        // Experience tower: black mirror glass in big panels, a faint seam grid, very few lit rooms.
        envG = min(envG, vec3(.7)); // a neighbour's neon in the glass must not run through the billboard
        vec2 pq = vec2(u / 1.8, y / 3.6);
        vec2 pf = fract(pq);
        float seam = 1. - smoothstep(0.015, 0.035, min(min(pf.x, 1. - pf.x) * 1.8, min(pf.y, 1. - pf.y) * 3.6) / 1.8);
        float litW = step(0.985, hash12(floor(pq) + seed * 7.));
        #ifdef MODEL
          litW *= 1. - behindBoard(vW, n);
          L *= .25; // by day it stays black: what shows is the sky and the city in the glass, not a grey wall
        #endif
        vec3 blackGlass = vec3(0.002, 0.0025, 0.004) + envG * mix(mix(0.05, 0.17, uDay), 0.45, Fg) * vec3(0.85, 0.9, 1.0) + vec3(.02, .022, .028) * L;
        col = blackGlass * (1. - 0.6 * seam) + uWin1 * litW * 0.08 * winGain;
      }
        } else {

    vec2 cs = style < 0.5 ? vec2(2.7, 3.6) : style < 1.5 ? vec2(1.5, 3.6) : style < 2.5 ? vec2(1.9, 3.6) : vec2(3.0, 3.6);
    if (kind > 1.5 && kind < 2.5) cs = vec2(2.6, 3.6);
    vec2 q = vec2(u, y) / cs;
    vec2 cell = floor(q);
    vec2 f = fract(q);
    vec2 grp = style < 0.5 ? cell : style < 1.5 ? vec2(floor(cell.x / 5.), cell.y) : style < 2.5 ? cell : vec2(floor(cell.x / 2.), cell.y);
    if (kind > 0.5 && kind < 1.5) grp = vec2(floor(cell.x / 4.), cell.y);
    if (kind > 1.5 && kind < 2.5) grp = vec2(cell.x, floor(cell.y / 5.));
    float h = hash12(grp + seed * 113.7 + face * 17.1);
    float h2 = hash12(grp * 1.7 + seed * 37.3 + face);

    float mx, my;
    if (style < 0.5) { mx = smoothstep(.12,.17,f.x) * smoothstep(.88,.83,f.x); my = smoothstep(.22,.27,f.y) * smoothstep(.82,.77,f.y); }
    else if (style < 1.5) { mx = smoothstep(.02,.06,f.x) * smoothstep(.98,.94,f.x); my = smoothstep(.30,.34,f.y) * smoothstep(.86,.82,f.y); }
    else if (style < 2.5) { mx = smoothstep(.30,.36,f.x) * smoothstep(.92,.86,f.x); my = smoothstep(.08,.12,f.y) * smoothstep(.95,.91,f.y); }
    else { mx = smoothstep(.01,.03,f.x) * smoothstep(.99,.97,f.x); my = smoothstep(.04,.08,f.y) * smoothstep(.97,.93,f.y); }
    // fins: deep vertical ribs every 3.2 m, windows recessed between them
    float finP = fract(u / 3.2);
    float fin = kind > 3.5 ? smoothstep(0.2, 0.12, min(finP, 1. - finP)) : 0.;
    if (kind > 0.5 && kind < 1.5) { mx = 1. - 0.85 * smoothstep(0.03, 0.0, min(f.x, 1. - f.x)); my = smoothstep(.36,.40,f.y) * smoothstep(.64,.60,f.y); }
    if (kind > 1.5 && kind < 2.5) { mx = smoothstep(.40,.44,f.x) * smoothstep(.60,.56,f.x); my = smoothstep(.0,.05,f.y) * smoothstep(1.,.95,f.y); }
    float win = mx * my * (1. - fin);
    if (kind > 2.5 && kind < 3.5) {
      // lit rooms gather in soft clusters at night; by day the glazing itself shows, in square blocks of bays
      float blob = smoothstep(0.56, 0.62, noise2(vec2(u / 14., y / 20.) + seed * 9.));
      win *= mix(blob, step(0.52, hash12(floor(cell / vec2(3., 5.)) + seed * 57. + face)), uDay);
    }
    win *= smoothstep(0.6, 1.4, min(u, 2. * halfW - u));
    win *= step(y, yTop - 1.4);
    #ifdef MODEL
      win *= step(yBase + .8, y) * (mk > 5.5 && mk < 6.5 ? 0. : 1.);
    #endif
    shopBand = yBase < 0.5 ? 1. - step(5.2, y) : 0.;
    win *= 1. - shopBand;

    // A few windows switch on/off every few seconds; a very few flicker.
    float slow = floor(uTime / 9. + h * 7.);
    float change = step(0.975, hash12(grp + slow));
    // Offices light up floor by floor: some floors busy, some dark.
    float floorBusy = hash12(vec2(cell.y, seed * 7.3 + face));
    float litP = vInfo.y * mix(0.25, 1.8, floorBusy * floorBusy) * (kind > 2.5 && kind < 3.5 ? 1.6 : 0.6);
    float lit = abs(step(h, litP) - change);
    lit *= 1. - step(0.994, h2) * step(0.5, fract(sin(uTime * (7. + h2 * 9.)) * 43758.5));
    vec3 wc = h2 < 0.62 ? uWin0 : h2 < 0.985 ? uWin1 : uWin2; // warm homes, cool offices, rare neon
    float blinds = 0.55 + 0.45 * smoothstep(0.2, 0.8, noise2(vec2(f.x * 3. + h * 20., h2 * 9.)));
    vec3 lightC = wc * (0.22 + 0.75 * hash11(h * 31.)) * (0.55 + 0.45 * (1. - f.y)) * blinds * winGain;

    // Interior mapping: trace the view ray into a box-shaped room behind each window, so lit
    // windows show a ceiling, floor and walls that shift with parallax instead of a flat colour.
    {
      vec3 tu = sideX ? vec3(0., 0., sign(n.x)) : vec3(-sign(n.z), 0., 0.);
      vec3 rd = normalize(vW - cameraPosition);
      vec3 d = vec3(dot(rd, tu), rd.y, max(dot(rd, -n), 0.05));
      float depth = cs.x * 1.3 + 2.0;
      vec3 p0 = vec3(f.x * cs.x, f.y * cs.y, 0.);
      float tx = d.x > 0. ? (cs.x - p0.x) / d.x : -p0.x / min(d.x, -1e-4);
      float ty = d.y > 0. ? (cs.y - p0.y) / d.y : -p0.y / min(d.y, -1e-4);
      float tz = depth / d.z;
      float t = min(min(tx, ty), tz);
      vec3 hp = p0 + d * t;
      float shade;
      if (t == tz) {
        // back wall, with dark furniture shapes along the bottom
        float furn = step(hp.y, cs.y * (0.22 + 0.2 * hash11(h * 7.3 + floor(hp.x / cs.x * 3.)))) * step(0.35, hash11(h * 3.1));
        shade = 0.72 * (1. - 0.75 * furn);
      } else if (t == ty) {
        if (d.y > 0.) {
          // ceiling with a lamp
          vec2 c = (hp.xz - vec2(cs.x * 0.5, depth * 0.45)) / vec2(cs.x * 0.35, depth * 0.3);
          shade = 1.0 + 1.6 * exp(-dot(c, c) * 2.);
        } else shade = 0.32; // floor
      } else shade = 0.5 + 0.12 * h; // side walls
      shade *= 1. - 0.35 * hp.z / depth;
      lightC *= shade;
    }

    // a mullion through wide windows and a darker frame edge: panes, not flat rectangles
    float mull = smoothstep(0.02, 0.0, abs(f.x - 0.5) - 0.012) * (style < 0.5 || style > 2.5 ? 1. : 0.);
    lightC *= (1. - 0.75 * mull) * (0.7 + 0.3 * mx * my);
    vec3 V = normalize(cameraPosition - vW);
    // Glass reflects the real city (a cube capture of the scene). Each pane sits a hair off
    // plane, so reflections break up pane by pane the way real curtain walls do.
    vec3 tA = sideX ? vec3(0., 0., 1.) : vec3(1., 0., 0.);
    vec3 pn = normalize(n + tA * (hash12(cell + seed * 3.1) - 0.5) * 0.07 + vec3(0., (hash12(cell * 1.7 + seed) - 0.5) * 0.04, 0.));
    float F = 0.04 + 0.96 * pow(1. - max(dot(V, pn), 0.), 5.);
    vec3 env = envAt(reflect(-V, pn));
    bool curtain = style > 2.5;
    vec3 tint = hash11(seed * 17.) < 0.5 ? vec3(0.55, 0.85, 0.9) : vec3(0.95, 0.8, 0.6);
    vec3 glass = vec3(0.004, 0.006, 0.010) + env * mix(curtain ? 0.1 : 0.06, 0.55, F) * uGlassRefl * (curtain ? tint : vec3(0.8));
    // by day panes are dark inside and carry the sky
    glass += (env * mix(curtain ? .34 : .22, .5, F) * tint + vec3(.02, .025, .03) * L) * uDay;
    float slab = smoothstep(0.035, 0.0, abs(f.y - 0.02));
    // Concrete: layered grain, precast panel joints every two bays and at each floor, darker and
    // wetter toward the street, lighter where the slab edge catches the sky.
    // Photo texture for grain, cracks and stains (normalised so the tower's tint stays in charge),
    // its normal map for relief under a soft top-down sky light, and its roughness for a wet sheen.
    float useA = step(pal, 0.55);
    vec2 tuv = vec2(u + seed * 37., y);
    vec2 uvA = tuv / uFacAInfo.x;
    vec2 uvB = tuv / uFacBInfo.x;
    vec3 tCol = mix(texture2D(uFacB, uvB).rgb * uFacBInfo.y, texture2D(uFacA, uvA).rgb * uFacAInfo.y, useA);
    vec3 tNor = mix(texture2D(uFacBn, uvB).xyz, texture2D(uFacAn, uvA).xyz, useA) * 2. - 1.;
    float tRough = mix(texture2D(uFacBr, uvB).r, texture2D(uFacAr, uvA).r, useA);
    float relief = 0.8 + 0.35 * clamp(dot(normalize(tNor), normalize(vec3(0.15, 0.55, 0.82))), 0., 1.);
    vec3 wall = concrete * mix(vec3(1.), tCol, 0.85) * relief * (0.8 + 0.35 * fbm(vec2(u, y) * 0.08 + seed * 7.));
    float bay = fract(u / (cs.x * 2.));
    float joint = smoothstep(0.06, 0.0, min(bay, 1. - bay) * cs.x * 2.);
    wall *= 1. - 0.35 * joint;
    wall *= 1. - 0.4 * slab;
    wall += concrete * 0.6 * smoothstep(0.06, 0.03, abs(f.y - 0.06)); // slab nose highlight
    wall *= mix(0.55, 1., smoothstep(0., 14., y));
    // the same cladding in daylight
    vec3 wallDay = vec3(0.);
    if (uDay > .001) {
      wallDay = skin * mix(vec3(1.), tCol, 0.7) * (.72 + .4 * relief) * (.88 + .24 * fbm(vec2(u, y) * 0.08 + seed * 7.));
      wallDay *= (1. - .4 * joint) * (1. - .35 * slab) * (1. + .18 * smoothstep(0.06, 0.03, abs(f.y - 0.06)));
      wallDay *= mix(.72, 1., smoothstep(0., 14., y)) * (1. - .42 * fin * step(.5, finP)) * L;
    }
    // Lit rooms spill a little light onto the wall around their window.
    float dS = length((f - vec2(0.5, 0.55)) * cs);
    wall += wc * winGain * lit * exp(-dS * dS * 0.9) * 0.012 * (1. - win);
    // Rain-wet cladding mirrors the neon: dark walls are read by their reflections.
    // (capped at grazing angles, or whole walls turn into pale mirrors)
    wall += env * min(F, 0.25) * (0.07 + 0.25 * (1. - tRough));
    // fins: lit edge on the rib, darker recess beside it
    wall *= 1. - 0.5 * fin * step(0.5, finP);
    wall += env * fin * 0.12 + concrete * fin * 1.5;
    // Uplights: pools of light at the foot of some towers washing up the dark walls.
    float upk = hash11(seed * 29.1);
    if (upk < 0.55 && mode < 0.5) {
      float bw = 9.;
      float bx = (fract(u / bw) - 0.5) * bw;
      float spread = 0.7 + y * 0.07;
      float cone = exp(-bx * bx / (2. * spread * spread)) * exp(-y / 26.) * (0.6 + 0.4 * step(0.5, hash11(floor(u / bw) + seed * 5.)));
      vec3 upC = upk < 0.25 ? vec3(1.0, 0.55, 0.22) : upk < 0.4 ? uGlowB : uGlowA;
      wall += upC * cone * 0.3 * uNeon * (1. - uDay);
    }
    wall += flareLight(vW, n) * 0.08;
    // Rain-stain streaks running down the concrete from each ledge.
    float streak = smoothstep(0.5, 0.85, noise2(vec2(u * 0.9 + seed * 5., y * 0.04)));
    wall *= 1. - 0.38 * streak * (0.55 + 0.45 * noise2(vec2(u * 4., y * 0.6)));
    wall += vec3(0.010, 0.014, 0.026) * max(dot(n, uMoonDir), 0.);
    wall = mix(wall, wallDay * (1. - .22 * streak), uDay);

    if (kind > 0.5 && kind < 1.5) lightC *= 0.65;
    vec3 detail = mix(wall, mix(glass, lightC + env * F * 0.35, lit), win);
    // Far away the window grid is smaller than a pixel: show its average instead of shimmering.
    float px = max(fwidth(q.x), fwidth(q.y));
    float patchy = noise2(q / 7. + seed * 3.1 + face);
    vec3 avg = mix(wall, mix(glass, wc * 0.8 * winGain, vInfo.y * (0.4 + 0.9 * patchy)), 0.45);
    col = mix(detail, avg, smoothstep(0.45, 1.1, px));

    if (shopBand > 0.5) {
      float bay = floor(u / 6.);
      float hb = hash12(vec2(bay, seed * 9.1 + face));
      vec2 bf = vec2(fract(u / 6.), y / 5.2);
      float gS = smoothstep(.04,.08,bf.x) * smoothstep(.96,.92,bf.x) * smoothstep(.02,.05,bf.y) * smoothstep(.66,.62,bf.y);
      vec3 shopC = hb < 0.4 ? uWin0 : hb < 0.65 ? uGlowA : hb < 0.85 ? uGlowB : uWin1;
      float on = step(0.15, hb);
      col = mix(wall * 0.6, shopC * (0.9 + 0.8 * bf.y) * on * winGain, gS);
      float fascia = smoothstep(.70,.72,bf.y) * smoothstep(.86,.84,bf.y);
      col += shopC * fascia * 2.2 * on * uNeon * step(0.5, hb);
    }
    }
    // A full-height neon slot down the middle of the face on a few towers, pulsing slowly.
    float sk = hash11(seed * 43.9);
    if (sk < 0.14 && halfW > 8. && mode < 0.5 && yTop - yBase > 30.) {
      float sw = abs(u - halfW);
      // Never thinner than ~1.5 px, so it stays a solid line at any distance (no crawling dots),
      // and one long, soft band of extra light drifts up it.
      float sWid = max(0.45, fwidth(u) * 1.6);
      float strip = (1. - smoothstep(sWid * 0.5, sWid, sw)) * min(1., 0.45 / sWid);
      float pulse = 0.7 + 0.3 * (0.5 + 0.5 * sin((y / 220. - uTime * 0.04 + seed * 7.) * 6.2832));
      col = mix(col, vec3(0.), strip * uDay); // by day the tube covers the wall rather than adding to it
      col += edgeColor(1. + floor(sk / 0.14 * 4.)) * strip * 2.4 * pulse * uNeon;
      col += edgeColor(1. + floor(sk / 0.14 * 4.)) * exp(-sw * 0.6) * 0.04 * uNeon;
    }
    #ifdef MODEL
    if (mode > 1.5 && mk < 1.5 && halfW > 1.6 && yTop - yBase > 9.) {
      // The black tower: hair-thin light along every edge of its glass, which is what draws its shape at night.
      float e = min(min(u, 2. * halfW - u), yTop - y);
      float w = max(.16, fwidth(u) + fwidth(y));
      float line = (1. - smoothstep(w * .5, w, e)) * min(1., .16 / w + .25);
      line *= 1. - behindBoard(vW, n);
      float run = .75 + .25 * sin((y / 160. - uTime * .05) * 6.2832); // a slow breath of light climbing it
      col = mix(col, vec3(0.), line * uDay * .8);
      col += edgeColor(1.) * (line * 1.5 * run + exp(-e * .9) * .018) * uNeon;
    } else
    #endif
    if (edge > 0.5 && (mk < 1.5 || mk > 5.5) && halfW > NEON_MIN_HALF && yTop - yBase > NEON_MIN_HEIGHT) {
      // Steady corner lines, anti-aliased: a minimum on-screen width keeps distant ones solid
      // instead of breaking into a flickering dotted pattern.
      float e = min(u, 2. * halfW - u);
      float eWid = max(0.5, fwidth(u) * 1.6);
      float line = (1. - smoothstep(eWid * 0.4, eWid, e)) * min(1., 0.5 / eWid);
      #ifdef MODEL
        // along the top as well (the boxes have real tubes there)
        float eH = max(0.5, fwidth(y) * 1.6);
        line = max(line, (1. - smoothstep(eH * 0.4, eH, yTop - y)) * min(1., 0.5 / eH));
      #endif
      col = mix(col, vec3(0.), line * uDay);
      #ifdef MODEL
        col += edgeColor(edge) * (line * 4.2 + exp(-min(e, yTop - y) * .45) * .05) * uNeon; // and a soft spill on the wall
      #else
        col += edgeColor(edge) * line * 3.0 * uNeon;
      #endif
    }
    col += streetGlow;
  }
  col = clamp(col, 0., 40.);
  col = applyFog(col, vW);
  gl_FragColor = vec4(col, 1.);
  ${GLSL_OUTPUT}
}
`;

export function createBuildingMaterial(): THREE.ShaderMaterial {
  const c = (hex: string) => ({ value: new THREE.Color(hex) });
  return new THREE.ShaderMaterial({
    name: 'building',
    vertexShader: vertex,
    fragmentShader: fragment,
    uniforms: {
      ...shared,
      uFloor: { value: new THREE.Vector2(3.6, 0) },
      uInfo: { value: new THREE.Vector4() },
      uMoonDir: { value: new THREE.Vector3(-0.4, 0.6, 0.5).normalize() },
      uWin0: c('#ffb46a'),
      uWin1: c('#b8dcff'),
      uWin2: c('#a58bff'),
      uGlowA: { value: new THREE.Color('#ff7a3a') },
      uGlowB: { value: COLORS.cyan.clone() },
      uEdge1: { value: COLORS.cyan.clone() },
      uEdge2: { value: new THREE.Color('#ff3fa8') },
      uEdge3: { value: COLORS.violet.clone() },
      uEdge4: { value: COLORS.amber.clone() },
      uWindowGain: { value: 0.8 },
      uEnvCube: { value: null },
      uEnvDay: { value: null },
      uGlassRefl: { value: 1.0 },
      uFlare: { value: Array.from({ length: 6 }, () => new THREE.Vector4(0, 0, 0, 0)) },
      uFacA: { value: null },
      uFacAn: { value: null },
      uFacAr: { value: null },
      uFacAInfo: { value: new THREE.Vector3(8, 1, 0) },
      uFacB: { value: null },
      uFacBn: { value: null },
      uFacBr: { value: null },
      uFacBInfo: { value: new THREE.Vector3(2.7, 1, 0) },
    },
  });
}

/** The same facades for models. Shares the city material's uniforms (textures and captures are set there, later). */
export function createModelMaterial(
  city: THREE.ShaderMaterial,
  own: Record<string, THREE.IUniform> = {},
): THREE.ShaderMaterial {
  const m = new THREE.ShaderMaterial({
    name: 'building-model',
    vertexShader: modelVertex,
    fragmentShader: fragment,
    defines: { MODEL: 1 },
  });
  m.uniforms = { ...city.uniforms, ...own }; // the uniform objects themselves, not copies
  return m;
}
