import * as THREE from 'three';
import { FullScreenQuad, Pass } from 'three/examples/jsm/postprocessing/Pass.js';
import type { Brush } from './brush';

/** a part of the drawing buffer, in pixels from its bottom left */
export type Area = { x: number; y: number; w: number; h: number };
/** px round the liquid that its rim bends into view */
const BEND = 48;

/** 0 … 1 as a half float (fine enough for a depth) */
const HALF = Uint16Array.from({ length: 2049 }, (_, i) => THREE.DataUtils.toHalfFloat(i / 2048));

const depthGrid = (w: number, h: number) => {
  const t = new THREE.DataTexture(
    new Uint16Array(w * h * 2),
    w,
    h,
    THREE.RGFormat,
    THREE.HalfFloatType,
  );
  t.minFilter = t.magFilter = THREE.LinearFilter;
  return t;
};

/**
 * Paints the scene's other time of day into the frame, inside the brush's liquid. The scene is drawn a second time, but
 * only in the box round it, before bloom and grading, which read `mask` to treat each side as its own. The liquid has a
 * body: its rim bends what is behind it and catches the light, and by day a film of wet glass stays where it has been.
 */
export class BrushPass extends Pass {
  /** turns the world over to its other time of day (with the area about to be drawn), and back again (null) */
  flip: (area: Area | null) => void = () => {};
  /** white inside the liquid */
  readonly mask: THREE.CanvasTexture;
  private ctx: CanvasRenderingContext2D;
  private other = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType });
  private depths = depthGrid(1, 1);
  private mixMat: THREE.ShaderMaterial;
  private quad = new FullScreenQuad();
  private w = 1;
  private h = 1;
  private area: Area = { x: 0, y: 0, w: 0, h: 0 };
  private scene: THREE.Scene;
  private camera: THREE.Camera;

  constructor(scene: THREE.Scene, camera: THREE.Camera) {
    super();
    this.scene = scene;
    this.camera = camera;
    this.enabled = false;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 1;
    this.ctx = canvas.getContext('2d', { alpha: false })!;
    this.mask = new THREE.CanvasTexture(canvas);
    this.mask.generateMipmaps = false;
    this.mask.minFilter = THREE.LinearFilter;
    this.mixMat = new THREE.ShaderMaterial({
      uniforms: {
        tDiffuse: { value: null },
        tOther: { value: this.other.texture },
        tMask: { value: this.mask },
        tDepth: { value: this.depths },
        uPage: { value: new THREE.Vector2(1, 1) }, // px
        uGrid: { value: new THREE.Vector4(1, 1, 1, 0) }, // cells across and down, px a cell, margin
        uTint: { value: new THREE.Vector3(1, 1, 1) },
        uFilm: { value: 0 },
      },
      vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D tDiffuse, tOther, tMask, tDepth;
        uniform vec2 uPage;
        uniform vec4 uGrid;
        uniform vec3 uTint;
        uniform float uFilm;
        varying vec2 vUv;
        // the grid smoothed over its cells (bicubic, four taps): the rim's light would show every step otherwise
        vec2 depth(vec2 px){
          vec2 p = (px + uGrid.w) / uGrid.z - 0.5;
          vec2 f = fract(p);
          p -= f;
          vec2 w0 = (1.0 - f) * (1.0 - f) * (1.0 - f) / 6.0;
          vec2 w1 = (4.0 - 6.0 * f * f + 3.0 * f * f * f) / 6.0;
          vec2 w3 = f * f * f / 6.0;
          vec2 w2 = 1.0 - w0 - w1 - w3;
          vec2 a = w0 + w1, b = w2 + w3;
          vec2 pa = (p - 0.5 + w1 / a) / uGrid.xy, pb = (p + 1.5 + w3 / b) / uGrid.xy;
          return (texture2D(tDepth, pa).rg * a.x + texture2D(tDepth, vec2(pb.x, pa.y)).rg * b.x) * a.y
               + (texture2D(tDepth, vec2(pa.x, pb.y)).rg * a.x + texture2D(tDepth, pb).rg * b.x) * b.y;
        }
        void main(){
          vec2 px = vec2(vUv.x, 1.0 - vUv.y) * uPage;
          vec2 d = depth(px);
          vec3 here = texture2D(tDiffuse, vUv).rgb;
          gl_FragColor = vec4(here, 1.0);
          float m = texture2D(tMask, vUv).r;
          if (d.g < 0.48 && m < 0.002) return;
          vec2 dx = (depth(px + vec2(3.0, 0.0)) - depth(px - vec2(3.0, 0.0))) / 6.0;
          vec2 dy = (depth(px + vec2(0.0, 3.0)) - depth(px - vec2(0.0, 3.0))) / 6.0;

          // the film behind it: a faint pane, sliding what is under it
          float film = smoothstep(0.5, 0.512, d.g) * uFilm;
          if (film > 0.0) {
            vec2 s = vec2(dx.g, dy.g);
            float l = length(s) + 1e-5;
            float rim = 1.0 - smoothstep(0.0, 26.0, (d.g - 0.5) / l);
            vec2 to = vUv + vec2(s.x, -s.y) / l / uPage * (4.0 + 12.0 * rim * rim);
            here = mix(here, texture2D(tDiffuse, to).rgb * 0.9 + uTint * (0.02 + 0.1 * rim * rim), film);
          }

          // the liquid itself: a thick clear drop of the other time of day
          vec2 s = vec2(dx.r, dy.r);
          float l = length(s) + 1e-5;
          vec2 n = s / l;                         // in from the edge
          float inside = max(0.0, d.r - 0.5) / l; // px from the edge
          float rim = (1.0 - smoothstep(0.0, 30.0, inside)) * smoothstep(0.0, 0.0012, l);
          vec2 off = vec2(n.x, -n.y) / uPage * rim * rim * 34.0;
          vec3 there;
          there.r = texture2D(tOther, vUv + off * 0.88).r;
          there.g = texture2D(tOther, vUv + off).g;
          there.b = texture2D(tOther, vUv + off * 1.12).b;
          // light from the top left on its shoulder, a fainter glint across from it, and a thin bright lip
          float lit = dot(-n, vec2(-0.552, -0.834));
          float shoulder = smoothstep(1.0, 5.0, inside) * (1.0 - smoothstep(5.0, 15.0, inside));
          there *= 1.0 - 0.28 * rim * smoothstep(0.1, -0.9, lit);
          there += uTint * shoulder * (0.95 * pow(max(lit, 0.0), 3.0) + 0.38 * pow(max(-lit, 0.0), 5.0));
          there += uTint * 0.22 * (1.0 - smoothstep(0.0, 2.5, inside));
          gl_FragColor.rgb = mix(here, there, m);
        }`,
      depthTest: false,
      depthWrite: false,
      blending: THREE.NoBlending,
    });
  }

  setSize(w: number, h: number): void {
    this.w = w;
    this.h = h;
  }

  /** The light on the liquid's rim, and how much of the film behind it shows. */
  light(r: number, g: number, b: number, film: number): void {
    this.mixMat.uniforms.uFilm.value = film;
    (this.mixMat.uniforms.uTint.value as THREE.Vector3).set(r, g, b);
  }

  /** This frame's liquid, on a page w × h CSS px. */
  set(brush: Brush, w: number, h: number): void {
    this.enabled = brush.active;
    if (!this.enabled) return;
    const { ctx, mask } = this;
    if (ctx.canvas.width !== w || ctx.canvas.height !== h) {
      ctx.canvas.width = w;
      ctx.canvas.height = h;
      mask.dispose(); // a texture can't change size
    }
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, w, h);
    let [x0, y0, x1, y1] = [w, h, 0, 0];
    ctx.beginPath();
    for (const line of brush.outlines) {
      for (let i = 0; i < line.length; i += 2) {
        const x = line[i];
        const y = line[i + 1];
        if (i) ctx.lineTo(x, y);
        else ctx.moveTo(x, y);
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
      ctx.closePath();
    }
    ctx.fillStyle = '#fff';
    ctx.fill('evenodd');
    mask.needsUpdate = true;

    const { gw, gh, ink, film } = brush;
    const u = this.mixMat.uniforms;
    if (this.depths.image.width !== gw || this.depths.image.height !== gh) {
      this.depths.dispose();
      u.tDepth.value = this.depths = depthGrid(gw, gh);
    }
    const to = this.depths.image.data as unknown as Uint16Array;
    for (let i = 0, n = gw * gh; i < n; i++) {
      to[i * 2] = HALF[(ink[i] * 2048) | 0];
      to[i * 2 + 1] = HALF[(film[i] * 2048) | 0];
    }
    this.depths.needsUpdate = true;
    u.uPage.value.set(w, h);
    u.uGrid.value.set(gw, gh, brush.cell, brush.margin);

    const k = this.w / w;
    const left = Math.max(0, Math.floor((x0 - BEND) * k));
    const bottom = Math.max(0, Math.floor((h - y1 - BEND) * k));
    this.area = {
      x: left,
      y: bottom,
      w: Math.min(this.w, Math.ceil((x1 + BEND) * k)) - left,
      h: Math.min(this.h, Math.ceil((h - y0 + BEND) * k)) - bottom,
    };
    if (!brush.outlines.length) this.area.w = 0;
  }

  render(
    renderer: THREE.WebGLRenderer,
    writeBuffer: THREE.WebGLRenderTarget,
    readBuffer: THREE.WebGLRenderTarget,
  ): void {
    const { x, y, w, h } = this.area;
    if (w > 0 && h > 0) {
      this.other.setSize(this.w, this.h); // when first needed: a phone never does
      this.other.scissorTest = true;
      this.other.scissor.set(x, y, w, h);
      this.flip(this.area);
      renderer.setRenderTarget(this.other);
      renderer.clear();
      renderer.render(this.scene, this.camera);
      this.flip(null);
    }
    this.mixMat.uniforms.tDiffuse.value = readBuffer.texture;
    this.quad.material = this.mixMat;
    renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer);
    this.quad.render(renderer);
  }

  dispose(): void {
    this.mask.dispose();
    this.other.dispose();
    this.depths.dispose();
    this.mixMat.dispose();
    this.quad.dispose();
  }
}
