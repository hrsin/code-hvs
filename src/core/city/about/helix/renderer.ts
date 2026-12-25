// Draws the grains. WebGL 2 when there is one, a thinned-out Canvas 2D version otherwise.

import { css, mix, type RGB } from '../shared/color';
import { CAMERA, COS_ROLL, COS_TILT, SIN_ROLL, SIN_TILT, type Scene } from './scene';

/** The page's colours (shared/theme.css), 0 … 255. */
export interface Look {
  quiet: RGB;
  body: RGB;
  lit: RGB;
  mark: RGB;
  /** a colour for each category, for its beads while it is the chosen one */
  marks: RGB[];
  /** what the far side sinks into */
  back: RGB;
}

/** The colour of what is marked: the chosen category's own, or the page's mark. */
export const markOf = (look: Look, category: number): RGB => look.marks[category] ?? look.mark;

export interface Renderer {
  resize(width: number, height: number, dpr: number): void;
  draw(scene: Scene): void;
  dispose(): void;
}

const VERTEX = `#version 300 es
layout(location = 0) in vec4 home;
layout(location = 1) in vec3 moved;
layout(location = 2) in vec4 face;
layout(location = 3) in vec4 info;

uniform vec2 size;
uniform vec4 view;    // x, y, scale, height looked at
uniform vec4 pose;    // spin, twist, stretch, time
uniform vec4 pick;    // category, skill, chosen 0..1, wave
uniform vec3 light;   // x, y, power
uniform float wide;   // how far the strands are pushed apart
uniform float dpr;
uniform bool halo;

out vec4 tint;

uniform vec3 QUIET, BODY, ICE, LIME, BACK;

void main() {
  float group = info.x;
  float bud = step(1.0, info.w);
  float seed = fract(info.w);
  bool dust = group < -1.5;

  vec3 p = home.xyz + moved;
  float high = p.y;
  float turn = pose.x + pose.y * p.y;
  if (dust) {
    // dust winds slowly up round the helix
    p.y = mod(p.y + 2.0 + pose.w * (0.02 + seed * 0.04), 4.0) - 2.0;
    high = p.y;
    turn += pose.w * 0.06 * (seed + 0.3);
  }
  float c = cos(turn), s = sin(turn);
  mat2 spin = mat2(c, s, -s, c);
  mat2 tilt = mat2(${COS_TILT}, ${SIN_TILT}, ${-SIN_TILT}, ${COS_TILT});
  p.xz = spin * p.xz * pow(pose.z, -0.35) * wide;
  p.y = p.y * pose.z - view.w;
  p.yz = tilt * p.yz;
  p.xy = mat2(${COS_ROLL}, ${SIN_ROLL}, ${-SIN_ROLL}, ${COS_ROLL}) * p.xy;
  vec3 n = face.xyz;
  n.xz = spin * n.xz;
  n.yz = tilt * n.yz;

  // a dim key light from the upper left, and the cursor's light held in front of the tree
  float key = max(dot(n, normalize(vec3(-0.5, 0.75, 0.55))), 0.0);
  vec3 toLight = vec3(light.xy, 0.62) - p;
  float far = length(toLight);
  float lit = (0.25 + 0.75 * max(dot(n, toLight / far), 0.0)) * light.z * 1.25 / (1.0 + pow(far / 0.72, 4.0));
  float loose = dust ? 0.0 : smoothstep(0.01, 0.35, length(moved));

  vec3 stone = mix(QUIET, BODY, 0.25 + 0.75 * face.w);
  vec3 color = mix(BACK, stone, 0.62 + 0.38 * key) + BODY * lit * 0.5;
  float glow = clamp(lit * lit * (0.3 + 0.8 * face.w) + loose * 0.5, 0.0, 1.0);
  // light runs up the strands
  float run = pow(0.5 + 0.5 * sin(high * 5.0 - pose.w * 1.3), 8.0) * seed;
  if (group == -1.0) glow = max(glow, run * 0.55);
  color = mix(color, ICE, glow * 0.9);

  float lime = 0.0;
  if (bud > 0.5) {
    color = mix(ICE * 0.95, color, 0.25);
    lime = group == pick.x ? pick.z : 0.0;
    if (info.y == pick.y) lime = 1.0;
    else if (pick.y > -0.5) color = mix(BACK, color, 0.6);
    glow = 0.55;
  }
  float pulse = group == -1.0 ? exp(-pow((pick.w - info.z) / 0.12, 2.0)) : 0.0;
  lime = max(lime, pulse);
  color = mix(color, LIME * (0.8 + 0.3 * face.w), lime);
  glow = max(glow, lime * 0.75);
  // the far side sinks into the dark, so the turning reads at a glance
  float near = smoothstep(-0.95, 0.75, p.z);
  color = mix(BACK, color, 0.46 + 0.54 * near);
  glow *= 0.25 + 0.75 * near;
  if (dust) color = mix(BACK, color, 0.5);

  float scale = view.z * ${CAMERA.toFixed(1)} / (${CAMERA.toFixed(1)} - p.z);
  vec2 at = vec2(view.x + p.x * scale, view.y - p.y * scale);
  gl_Position = vec4(at / size * vec2(2, -2) + vec2(-1, 1), clamp(-p.z * 0.25, -1.0, 1.0), 1);
  float grain = home.w * scale * dpr * (1.0 + pulse * 0.5);
  if (halo) {
    tint = vec4(mix(BODY, LIME, lime), glow * 0.085);
    gl_PointSize = glow < 0.04 ? 0.0 : min(grain * 15.0, 120.0);
    if (glow < 0.04) gl_Position = vec4(2, 2, 2, 1);
  } else {
    tint = vec4(color, 1);
    gl_PointSize = max(grain, 1.0);
  }
  // the strands thin out towards their ends, and cleared skills are gone
  if (home.w < 0.0005 || seed < smoothstep(1.4, 1.95, abs(high))) gl_Position = vec4(2, 2, 2, 1);
}`;

const FRAGMENT = `#version 300 es
precision mediump float;
in vec4 tint;
uniform bool halo;
out vec4 color;
void main() {
  float d = length(gl_PointCoord - 0.5) * 2.0;
  if (d > 1.0) discard;
  if (halo) {
    float a = (1.0 - d) * (1.0 - d) * tint.a;
    color = vec4(tint.rgb * a, 0);
  } else color = vec4(tint.rgb, 1);
}`;

/** One halo for this many grains. At most 15: WebGL strides stop at 255 bytes. */
const HALO_EVERY = 12;

export function createWebGL(canvas: HTMLCanvasElement, scene: Scene, look: Look): Renderer | null {
  const gl = canvas.getContext('webgl2', {
    alpha: true,
    antialias: false,
    premultipliedAlpha: true,
  });
  if (!gl || gl.isContextLost()) return null;

  const program = gl.createProgram();
  for (const [type, source] of [
    [gl.VERTEX_SHADER, VERTEX],
    [gl.FRAGMENT_SHADER, FRAGMENT],
  ] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS))
      console.error(gl.getShaderInfoLog(shader));
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS))
    throw new Error(gl.getProgramInfoLog(program) ?? 'link failed');
  gl.useProgram(program);
  const uniform = (name: string) => gl.getUniformLocation(program, name);
  const at = {
    size: uniform('size'),
    view: uniform('view'),
    pose: uniform('pose'),
    pick: uniform('pick'),
    light: uniform('light'),
    wide: uniform('wide'),
    dpr: uniform('dpr'),
    halo: uniform('halo'),
    lime: uniform('LIME'),
  };

  for (const [name, c] of [
    ['QUIET', look.quiet],
    ['BODY', look.body],
    ['ICE', look.lit],
    ['BACK', look.back],
  ] as const) {
    gl.uniform3f(uniform(name), c[0] / 255, c[1] / 255, c[2] / 255);
  }

  const { helix } = scene;
  const buffers = [helix.home, scene.moved, helix.face, helix.info].map((data, i) => {
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, data, i === 1 ? gl.STREAM_DRAW : gl.STATIC_DRAW);
    return buffer;
  });
  const arrays = [1, HALO_EVERY].map((every) => {
    const array = gl.createVertexArray();
    gl.bindVertexArray(array);
    buffers.forEach((buffer, i) => {
      const parts = i === 1 ? 3 : 4;
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, parts, gl.FLOAT, false, parts * 4 * every, 0);
    });
    return array;
  });
  gl.clearColor(0, 0, 0, 0);
  gl.depthFunc(gl.LEQUAL);
  gl.blendFunc(gl.ONE, gl.ONE);

  return {
    resize(width, height, dpr) {
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(at.size, width, height);
      gl.uniform1f(at.dpr, dpr);
    },
    draw(s) {
      gl.bindBuffer(gl.ARRAY_BUFFER, buffers[1]);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, s.moved);
      // the beads slide along the strands
      const beads = s.helix.beadsFrom * 4;
      gl.bindBuffer(gl.ARRAY_BUFFER, buffers[0]);
      gl.bufferSubData(gl.ARRAY_BUFFER, beads * 4, s.helix.home, beads);
      gl.uniform4f(at.view, s.view.x, s.view.y, s.view.scale, s.view.height);
      gl.uniform4f(at.pose, s.spin, s.twist, s.stretch, s.time);
      gl.uniform4f(at.pick, s.category, s.skill, s.chosen, s.wave);
      gl.uniform3f(at.light, s.light.x, s.light.y, s.light.power);
      gl.uniform1f(at.wide, s.view.wide);
      const [r, g, b] = markOf(look, s.category);
      gl.uniform3f(at.lime, r / 255, g / 255, b / 255);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

      // soft halos first, so the glow sits behind the grains
      gl.enable(gl.BLEND);
      gl.disable(gl.DEPTH_TEST);
      gl.uniform1i(at.halo, 1);
      gl.bindVertexArray(arrays[1]);
      gl.drawArrays(gl.POINTS, 0, Math.floor((s.helix.count - 1) / HALO_EVERY) + 1);

      gl.disable(gl.BLEND);
      gl.enable(gl.DEPTH_TEST);
      gl.uniform1i(at.halo, 0);
      gl.bindVertexArray(arrays[0]);
      gl.drawArrays(gl.POINTS, 0, s.helix.count);
    },
    dispose() {
      for (const array of arrays) gl.deleteVertexArray(array);
      for (const buffer of buffers) gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
    },
  };
}

export function createCanvas2D(canvas: HTMLCanvasElement, look: Look): Renderer {
  const ctx = canvas.getContext('2d')!;
  let ratio = 1;
  return {
    resize(width, height, dpr) {
      ratio = dpr;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
    },
    draw(s) {
      const { home, face, info, count } = s.helix;
      const mark = markOf(look, s.category);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.scale(ratio, ratio);
      for (let i = 0; i < count; i += 5) {
        const h = i * 4;
        if (home[h + 3] < 0.0005) continue;
        const k = i * 3;
        const p = s.project(
          home[h] + s.moved[k],
          home[h + 1] + s.moved[k + 1],
          home[h + 2] + s.moved[k + 2],
        );
        const bead = info[h + 3] >= 1;
        const lit = Math.max(
          0,
          1 -
            Math.hypot(
              p.x - s.view.x - s.light.x * s.view.scale,
              p.y - s.view.y + s.light.y * s.view.scale,
            ) /
              170,
        );
        const grain = mix(
          mix(look.quiet, look.body, 0.25 + face[h + 3] * 0.75),
          look.lit,
          lit * lit * 0.8,
        );
        ctx.globalAlpha = p.z > 0 ? 1 : 0.4;
        ctx.fillStyle = bead
          ? css(info[h] === s.category || info[h + 1] === s.skill ? mark : look.lit)
          : css(grain);
        const size = home[h + 3] * s.view.scale * 2.2;
        ctx.fillRect(p.x - size / 2, p.y - size / 2, size, size);
      }
      ctx.globalAlpha = 1;
    },
    dispose() {},
  };
}
