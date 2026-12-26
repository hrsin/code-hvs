// The "Ferrofluid" button (button2.txt): a pool of glossy liquid that rises under the pointer, ripples behind it,
// and on a click surges and changes its words. The height field, the ray march and the studio's lights are as
// supplied. Changed: it takes the button's own size, is clear around the pool and its shadow, has a violet liquid
// for the night page (black on black would vanish), and has no scripted pointer.
import { animate, painterFor, still } from './painter';

const FRAGMENT = `#version 300 es
precision highp float;
uniform vec2 uRes;uniform float uDpr,uT,uLoop;uniform vec4 uBtn;uniform float uRad;
uniform vec3 uCur;uniform vec3 uTr[14];
uniform vec4 uPulse;    // click x,y, time since click (s), global spike amount
uniform vec2 uLab;      // label A, label B
uniform vec3 uLiquid,uLight;
uniform sampler2D uTex;
out vec4 o;
const float TAU=6.2831853;
float sq(float x){return x*x;}
float sdBox(vec2 p,vec2 b,float r){vec2 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}
float H(vec2 p){
 vec2 c=uBtn.xy,hb=uBtn.zw*.5;
 float d=sdBox(p-c,hb,uRad);
 float m=max(-d,0.);
 float h=7.*(1.-exp(-m/9.));
 float ph=TAU*uT/uLoop;
 float inner=smoothstep(2.,24.,m);
 h+=.45*sin(p.x*.03+ph)*sin(p.y*.05-ph*2.)*inner;
 vec2 b=p-uCur.xy;
 h+=uCur.z*7.*exp(-dot(b,b)/(2.*40.*40.))*inner;
 for(int i=0;i<14;i++){vec3 w=uTr[i];if(w.z<0.)continue;
  float r=length(p-w.xy),fr=r-150.*w.z;
  h+=1.5*exp(-w.z*2.6)*exp(-fr*fr/(2.*26.*26.))*cos(fr*.13)*inner;}
 vec2 k=p-uPulse.xy;float rc=length(k);
 h+=uPulse.w*16.*exp(-rc*rc/(2.*46.*46.))*inner;
 float a=uPulse.z-.25;
 if(a>0.){for(int j=0;j<3;j++){float aj=a-float(j)*.16;if(aj<0.)break;float rr=230.*aj;
  h+=(4.2-float(j)*1.1)*exp(-aj*1.3)*exp(-sq((rc-rr)/48.))*cos((rc-rr)*.1)*inner;}}
 return h;}
vec3 env(vec3 r){
 float a=length(r.xy);
 float room=mix(.006,1.,pow(smoothstep(.35,1.,a),1.6))*(.6+.4*clamp(-r.y/max(a,1e-3),-1.,1.));
 float sb=smoothstep(.05,0.,sdBox(r.xy-vec2(-.18,-.4),vec2(.3,.07),.05))*1.4;
 float st=smoothstep(.035,0.,sdBox(r.xy-vec2(.44,.06),vec2(.015,.22),.01))*.8;
 return vec3(room+sb+st)*uLight;}
void main(){
 vec2 p=vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y)/uDpr;
 vec2 c=uBtn.xy,hb=uBtn.zw*.5;
 float d=sdBox(p-c,hb,uRad);
 float sd=sdBox(p-c-vec2(0.,18.),hb-vec2(6.),uRad-6.);
 float shade=.2*exp(-max(sd,0.)/26.)+.12*exp(-max(d,0.)/5.);
 vec2 edge=min(p,uRes/uDpr-p);
 shade*=smoothstep(0.,24.,min(edge.x,edge.y)); // gone before the drawing ends
 vec4 col=vec4(0.,0.,0.,shade);
 if(sdBox(p-c+vec2(0.,22.),hb+vec2(0.,22.),uRad)<2.){
  float e=.8;
  vec2 q=p;float zh=80.,zl=0.;bool hit=false;
  for(int i=1;i<=22;i++){float z=80.*(1.-float(i)/22.);vec2 qq=p+vec2(0.,z*.7);if(H(qq)>=z){zl=z;hit=true;break;}zh=z;}
  if(hit){for(int j=0;j<5;j++){float zm=.5*(zh+zl);if(H(p+vec2(0.,zm*.7))>=zm)zl=zm;else zh=zm;}}
  q=p+vec2(0.,zl*.7);
  float dq=sdBox(q-c,hb,uRad);
  float h0=H(q),hx=H(q+vec2(e,0.)),hy=H(q+vec2(0.,e));
  vec3 n=normalize(vec3(-(hx-h0)/e,-(hy-h0)/e,1.));
  vec3 r=reflect(vec3(0.,0.,-1.),n);r.z=-r.z;
  float F=.05+.95*pow(1.-n.z,4.);
  vec3 f=uLiquid+env(r)*mix(.32,1.,F);
  f*=.8+.2*smoothstep(0.,7.,h0);
  vec3 L=normalize(vec3(-.35,-.6,.7));
  f+=vec3(1.)*pow(max(dot(reflect(-L,n),vec3(0.,.42,.9)),0.),60.)*.9;
  vec4 tx=textureLod(uTex,(q+n.xy*16.)*uDpr/uRes,.2);
  float ta=clamp(tx.r*uLab.x+tx.g*uLab.y,0.,1.)*(1.-smoothstep(18.,34.,h0-7.));
  f=min(mix(f,vec3(.97),ta*.94),1.);
  col=mix(col,vec4(f,1.),smoothstep(1./uDpr,-1./uDpr,dq));
 }
 o=col;}`;

/** The design's own button is 140 px tall; everything in the shader is in those px. */
const TALL = 140;
const LOOP = 8;
const RINGS = 14;
/** The click plays at twice the supplied speed, and the link opens once the second words are up. */
const CLICK_SPEED = 2;
export const LIQUID_WAIT = 560;

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const eOut = (u: number) => 1 - (1 - clamp(u)) ** 5;
const eIO = (u: number) => {
  u = clamp(u);
  return u < 0.5 ? 4 * u * u * u : 1 - (-2 * u + 2) ** 3 / 2;
};
/** A click, `a` s after it (-1: none): the waves' clock, the surge, and how much of each label shows. */
function clickState(a: number) {
  if (a < 0 || a > 4.4) return { pz: -1, glob: 0, la: 1, lb: 0 };
  return {
    pz: a,
    glob: a < 0.18 ? eOut(a / 0.18) : 1 - eIO((a - 0.18) / 0.55),
    la: Math.max(1 - eOut((a - 0.3) / 0.35), eIO((a - 3.6) / 0.6)),
    lb: eIO((a - 0.75) / 0.6) * (1 - eIO((a - 3.3) / 0.5)),
  };
}

export function liquid(
  button: HTMLElement,
  canvas: HTMLCanvasElement,
  label: string,
  done: string,
  day: boolean,
): () => void {
  const painter = painterFor(FRAGMENT);
  const ctx = canvas.getContext('2d');
  if (!painter || !ctx) return () => {};
  const { gl, at } = painter;
  const tex = gl.createTexture();
  const words = document.createElement('canvas');
  const bleed = () => button.offsetHeight / 2; // room for the raised liquid and the shadow
  let stale = true;
  const write = (w: number, h: number, dpr: number) => {
    words.width = w;
    words.height = h;
    const x = words.getContext('2d')!;
    const style = getComputedStyle(button);
    x.fillStyle = '#000';
    x.fillRect(0, 0, w, h);
    x.font = `${style.fontWeight} ${parseFloat(style.fontSize) * dpr}px ${style.fontFamily}`;
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.globalCompositeOperation = 'lighter';
    x.fillStyle = '#f00';
    x.fillText(label, w / 2, h / 2 + dpr);
    x.fillStyle = '#0f0';
    x.fillText(done, w / 2, h / 2 + dpr);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, words);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    stale = false;
  };
  // words drawn into a canvas don't change when their font arrives
  let alive = true;
  const style = getComputedStyle(button);
  void document.fonts.load(`${style.fontWeight} 18px ${style.fontFamily}`).then(
    () => (stale = alive),
    () => {},
  );

  let over = false;
  let hover = 0;
  let clock = 0;
  let clicked = -1;
  let sinceRing = 0;
  const pointer = { x: 0, y: 0 }; // in the design's px, from the drawing's corner
  const bulge = { x: 0, y: 0 };
  const press = { x: 0, y: 0 };
  const rings: { x: number; y: number; age: number }[] = [];
  const tr = new Float32Array(RINGS * 3);

  const place = (e: PointerEvent) => {
    const r = button.getBoundingClientRect();
    const k = TALL / button.offsetHeight;
    pointer.x = (e.clientX - r.left + bleed()) * k;
    pointer.y = (e.clientY - r.top + bleed()) * k;
  };
  const life = new AbortController();
  const { signal } = life;
  button.addEventListener(
    'pointerenter',
    (e) => {
      over = true;
      place(e);
      if (hover < 0.05) Object.assign(bulge, pointer);
    },
    { signal },
  );
  button.addEventListener('pointermove', place, { signal });
  button.addEventListener('pointerleave', () => (over = false), { signal });
  button.addEventListener(
    'click',
    (e) => {
      const k = TALL / button.offsetHeight;
      // a keyboard click has no pointer: the waves start from the middle
      Object.assign(
        press,
        e.detail === 0 ? { x: (button.offsetWidth / 2 + bleed()) * k, y: TALL } : pointer,
      );
      clicked = 0;
    },
    { signal },
  );

  const stop = animate(button, canvas, bleed, (dt, w, h, dpr) => {
    if (stale || words.width !== w || words.height !== h) write(w, h, dpr);
    const scale = (button.offsetHeight / TALL) * dpr; // device px in one of the design's px
    if (!still.matches) {
      clock = (clock + dt) % LOOP;
      if (clicked >= 0) clicked += dt * CLICK_SPEED;
    }
    hover += ((over ? 1 : 0) - hover) * (1 - Math.exp(-dt * 6));
    bulge.x += (pointer.x - bulge.x) * (1 - Math.exp(-dt * 7));
    bulge.y += (pointer.y - bulge.y) * (1 - Math.exp(-dt * 7));
    for (const r of rings) r.age += dt;
    sinceRing += dt;
    if (sinceRing > 0.075 && !still.matches) {
      sinceRing = 0;
      if (over && (!rings.length || Math.hypot(pointer.x - rings[0].x, pointer.y - rings[0].y) > 4))
        rings.unshift({ ...pointer, age: 0 });
      if (rings.length > RINGS) rings.pop();
    }
    tr.fill(-1);
    rings.forEach((r, i) => tr.set([r.x, r.y, r.age < 1.1 ? r.age : -1], i * 3));
    const s = clickState(still.matches ? -1 : clicked);
    return painter.paint(ctx, w, h, () => {
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.uniform2f(at('uRes'), w, h);
      gl.uniform1f(at('uDpr'), scale);
      gl.uniform1f(at('uT'), clock);
      gl.uniform1f(at('uLoop'), LOOP);
      gl.uniform4f(
        at('uBtn'),
        w / scale / 2,
        h / scale / 2,
        (button.offsetWidth / button.offsetHeight) * TALL,
        TALL,
      );
      gl.uniform1f(at('uRad'), TALL / 2);
      gl.uniform3f(at('uCur'), bulge.x, bulge.y, hover * (1 - s.glob));
      gl.uniform3fv(at('uTr'), tr);
      gl.uniform4f(at('uPulse'), press.x, press.y, s.pz, s.glob);
      gl.uniform2f(at('uLab'), s.la, s.lb);
      if (day) {
        gl.uniform3f(at('uLiquid'), 0.012, 0.012, 0.014);
        gl.uniform3f(at('uLight'), 1, 0.99, 0.97);
      } else {
        gl.uniform3f(at('uLiquid'), 0.16, 0.09, 0.36);
        gl.uniform3f(at('uLight'), 0.8, 0.7, 1);
      }
      gl.uniform1i(at('uTex'), 0);
    });
  });
  return () => {
    alive = false;
    stop();
    life.abort();
    gl.deleteTexture(tex);
  };
}
