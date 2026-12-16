// The "Induction" button (button1.txt): a dark plate with arcs crawling round its edge; more of them under the
// pointer, and a discharge on the click. Its shader as supplied, with two changes: it is clear outside the plate,
// so the city shows through, and it is drawn here rather than in an iframe, so it can be a link.
import { animate, painterFor, still } from './painter';

const FRAGMENT = `precision highp float;
uniform vec2 u_res;
uniform float u_time;
uniform float u_arcs;
uniform float u_flash;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453123);}
float noise(vec2 p){
  vec2 i=floor(p), f=fract(p);
  vec2 u=f*f*(3.0-2.0*f);
  return mix(mix(hash(i),hash(i+vec2(1.,0.)),u.x),
             mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),u.x),u.y);
}
float fbm(vec2 p){
  float v=0.0; float a=0.5;
  for(int i=0;i<4;i++){ v+=a*noise(p); p=p*2.05+vec2(9.7,3.1); a*=0.5; }
  return v;
}
float sdRBox(vec2 p, vec2 b, float r){
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
void main(){
  vec2 p = (gl_FragCoord.xy - 0.5 * u_res) / u_res.y;
  float ar = u_res.x / u_res.y;
  vec2 hs = vec2(ar * 0.5 - 0.2, 0.5 - 0.2);
  float d = sdRBox(p, hs, 0.14);
  float t = u_time;
  float hover = clamp(u_arcs / 6.0, 0.0, 1.0);
  float plate = 1.0 - smoothstep(-0.004, 0.004, d);
  vec3 plateCol = vec3(0.04, 0.05, 0.055);
  plateCol += vec3(0.014, 0.022, 0.035) * fbm(p * 9.0);
  plateCol += vec3(0.0, 0.25, 0.3) * exp(d * 9.0) * (0.25 + hover * 0.6);
  float a = atan(p.y, p.x);
  vec3 arcCol = vec3(0.0);
  for (int i = 0; i < 6; i++) {
    float fi = float(i);
    float w = clamp(u_arcs - fi, 0.0, 1.0);
    float n1 = fbm(vec2(a * 2.4 + fi * 11.3, t * (1.6 + fi * 0.27) + fi * 53.1));
    float off = (n1 - 0.5) * (0.11 + u_flash * 0.1);
    float seg = smoothstep(0.35, 0.75, noise(vec2(a * 1.8 + fi * 7.7, t * (0.9 + fi * 0.13) + fi * 19.0)));
    seg = 0.3 + 0.7 * seg;
    float g = 0.0042 / (abs(d + off) + 0.006);
    arcCol += (vec3(0.0, 0.75, 0.9) * g + vec3(0.6, 1.0, 0.95) * g * g * 0.55) * w * seg;
  }
  float outerMask = 1.0 - smoothstep(0.04, 0.15, d);
  vec3 light = arcCol * (0.6 + 0.4 * hover) * outerMask;
  float ring = 0.006 / (abs(d) + 0.006);
  light += vec3(0.8, 0.98, 1.0) * ring * u_flash * 1.5 * outerMask;
  light += vec3(0.7, 0.95, 1.0) * u_flash * 0.16 * outerMask;
  vec3 col = min(plateCol * plate + light, 1.0);
  gl_FragColor = vec4(col, max(plate, clamp(max(light.r, max(light.g, light.b)), 0.0, 1.0)));
}`;

const IDLE = 2.4;
const ROUSED = 5.8;
/** ms from the click until the link opens: long enough to see the discharge */
export const ELECTRIC_WAIT = 200;

export function electric(button: HTMLElement, canvas: HTMLCanvasElement): () => void {
  const painter = painterFor(FRAGMENT);
  const ctx = canvas.getContext('2d');
  if (!painter || !ctx) return () => {};
  const { gl, at } = painter;
  let arcs = IDLE;
  let target = IDLE;
  let flash = 0;
  let crawl = 3;
  const life = new AbortController();
  const on = (type: string, act: () => void) =>
    button.addEventListener(type, act, { signal: life.signal });
  on('pointerenter', () => (target = ROUSED));
  on('pointerleave', () => (target = IDLE));
  on('focus', () => (target = ROUSED));
  on('blur', () => (target = IDLE));
  on('click', () => (flash = 1));
  // the plate is the middle 60% of the drawing's height, so the arcs have a third of the button's height around it
  const stop = animate(
    button,
    canvas,
    () => button.offsetHeight / 3,
    (dt, w, h) => {
      arcs += (target - arcs) * Math.min(1, dt * 5);
      flash *= Math.exp(-3.6 * dt);
      if (!still.matches) crawl += dt * (0.6 + (arcs / 6) * 1.1 + flash * 2);
      return painter.paint(ctx, w, h, () => {
        gl.uniform2f(at('u_res'), w, h);
        gl.uniform1f(at('u_time'), crawl);
        gl.uniform1f(at('u_arcs'), arcs);
        gl.uniform1f(at('u_flash'), still.matches ? 0 : flash);
      });
    },
  );
  return () => {
    stop();
    life.abort();
  };
}
