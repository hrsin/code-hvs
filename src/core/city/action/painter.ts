import { media } from '@core/city/media';
// One WebGL context for each button design, however many buttons use it: every button is drawn there in turn and
// copied into its own 2D canvas. (Browsers allow only a few contexts, and the city, map and helix need theirs.)

const VERTEX = `attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}`;
const VERTEX_3 = `#version 300 es
in vec2 p;void main(){gl_Position=vec4(p,0.,1.);}`;

export interface Painter {
  gl: WebGL2RenderingContext;
  at: (name: string) => WebGLUniformLocation | null;
  /** Draws one button, w × h device px, into its canvas. False once the context is lost. */
  paint: (to: CanvasRenderingContext2D, w: number, h: number, uniforms: () => void) => boolean;
}

const painters = new Map<string, Painter | null>();

/** The painter for a fragment shader; null where WebGL 2 isn't available. */
export function painterFor(fragment: string): Painter | null {
  if (!painters.has(fragment)) painters.set(fragment, create(fragment));
  return painters.get(fragment)!;
}

function create(fragment: string): Painter | null {
  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl2', { antialias: false });
  if (!gl) return null;
  const program = gl.createProgram();
  for (const [type, src] of [
    [gl.VERTEX_SHADER, fragment.startsWith('#version 300') ? VERTEX_3 : VERTEX],
    [gl.FRAGMENT_SHADER, fragment],
  ] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, src);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.error(
      'button shader:',
      gl.getProgramInfoLog(program),
      ...(gl.getAttachedShaders(program) ?? []).map((s) => gl.getShaderInfoLog(s)),
    );
    return null;
  }
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const p = gl.getAttribLocation(program, 'p');
  gl.enableVertexAttribArray(p);
  gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 0, 0);
  const places = new Map<string, WebGLUniformLocation | null>();
  return {
    gl,
    at: (name) => {
      if (!places.has(name)) places.set(name, gl.getUniformLocation(program, name));
      return places.get(name)!;
    },
    paint: (to, w, h, uniforms) => {
      if (gl.isContextLost()) return false;
      if (canvas.width < w) canvas.width = w;
      if (canvas.height < h) canvas.height = h;
      gl.viewport(0, 0, w, h);
      uniforms();
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      to.clearRect(0, 0, w, h);
      to.drawImage(canvas, 0, canvas.height - h, w, h, 0, 0, w, h);
      return true;
    },
  };
}

export const still = media('(prefers-reduced-motion: reduce)');

/**
 * Keeps a button's canvas sized (`bleed` px wider than the button on each side) and calls `frame` while it can be
 * seen. `frame` returns false to give up, and the button falls back to its plain look.
 */
export function animate(
  button: HTMLElement,
  canvas: HTMLCanvasElement,
  bleed: () => number,
  frame: (dt: number, w: number, h: number, dpr: number) => boolean,
): () => void {
  let raf = 0;
  let before = 0;
  let near = false;
  const step = (now: number) => {
    raf = near ? requestAnimationFrame(step) : 0;
    // the scene's cards are hidden or see-through until the camera reaches them
    if (!button.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return;
    const dt = Math.min(0.05, (now - before) / 1000);
    before = now;
    const dpr = Math.min(2, devicePixelRatio || 1);
    const b = bleed();
    const w = Math.round((button.offsetWidth + 2 * b) * dpr);
    const h = Math.round((button.offsetHeight + 2 * b) * dpr);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
      Object.assign(canvas.style, {
        left: `${-b}px`,
        top: `${-b}px`,
        width: `${w / dpr}px`,
        height: `${h / dpr}px`,
      });
    }
    if (frame(dt, w, h, dpr)) return void (button.dataset.drawn = '');
    delete button.dataset.drawn;
    near = false;
    cancelAnimationFrame(raf);
  };
  const seen = new IntersectionObserver((entries) => {
    near = entries.at(-1)!.isIntersecting;
    if (near && !raf) raf = requestAnimationFrame(step);
  });
  seen.observe(button);
  return () => {
    near = false;
    cancelAnimationFrame(raf);
    seen.disconnect();
  };
}
