import {
  CanvasTexture,
  DoubleSide,
  Group,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  MeshStandardNodeMaterial,
  PlaneGeometry,
  SRGBColorSpace,
  Vector3,
} from 'three/webgpu';
import { type N, T } from '../../engine/tsl';
import type { Front } from '../../engine/front';
import type { Project } from '../../sections';
import { U } from '../../engine/air';
import { type Pen, type Art, W, ART, layout } from './panel-art';
import { inkMaterial } from './panel-ink';

const { uniform, uv, min, texture, vec2, vec3, float, smoothstep } = T;

const H = 680;

const TOP = 330;

/** The words are drawn once, at twice the size, and thinned out for whatever the screen has; the picture is drawn a dozen times a second. */
const FINE = 2;

/** Metres from the camera at which a panel's words pass from the ordinary picture into the sharp one. */
const READ = [26, 34] as const;

/** Lines of text broken to a width. Returns the baseline after the last. */
export function wrap(
  q: Pen,
  text: string,
  x: number,
  y: number,
  width: number,
  step: number,
): number {
  let line = '';
  for (const w of text.split(' ')) {
    const t = line ? `${line} ${w}` : w;
    if (q.measureText(t).width > width && line) {
      q.fillText(line, x, y);
      y += step;
      line = w;
    } else line = t;
  }
  q.fillText(line, x, y);
  return y + step;
}

/** Five curved sheets of smoked glass, one to a project. The words stay still; the picture beneath them is drawn live. */
export class Panels {
  readonly list: Mesh[] = [];
  /** The words and pictures, drawn at every pixel of the screen (engine/post.ts). The glass stays in the city. */
  private paper = new Group();
  readonly sharp: Front = {
    front: this.paper,
    dress: (hidden) => this.dress(hidden),
    visible: (eye, ahead) => this.visible(eye, ahead),
  };
  private inks: { mesh: Mesh; light: N }[] = [];
  /** 1 where the sharp layer shows them, 0 where the glass carries its own. */
  private clear = uniform(0).setGroup(T.renderGroup!);
  private away = new Vector3();
  warm = false;
  private near: N[] = [];
  private faces: {
    x: Pen;
    t: CanvasTexture;
    art: Art;
    colour: string;
  }[] = [];
  private bin: { dispose(): void }[] = [];
  private turn = 0;
  constructor(
    projects: readonly Project[],
    into: Group,
    private place: (slot: number) => {
      x: number;
      y: number;
      z: number;
      look: [number, number, number];
    },
    arc: number,
  ) {
    const g = new PlaneGeometry(2.7, 3.4, 14, 1);
    const p = g.attributes.position!;
    for (let i = 0; i < p.count; i++) {
      const a = p.getX(i) / arc;
      p.setXYZ(i, Math.sin(a) * arc, p.getY(i), (1 - Math.cos(a)) * arc);
    }
    g.computeVertexNormals();
    this.bin.push(g);
    projects.forEach((q, i) => {
      const c = document.createElement('canvas');
      const still = document.createElement('canvas');
      c.width = W;
      c.height = H - TOP;
      still.width = W * FINE;
      still.height = H * FINE;
      const pen = still.getContext('2d')!;
      pen.scale(FINE, FINE);
      this.words(pen, q);
      const fine = new CanvasTexture(still);
      fine.colorSpace = SRGBColorSpace;
      fine.minFilter = LinearMipmapLinearFilter;
      fine.anisotropy = 8; // the side panels are seen from the side
      const t = new CanvasTexture(c);
      t.colorSpace = SRGBColorSpace;
      t.generateMipmaps = false;
      t.minFilter = LinearFilter;
      const near = uniform(i ? 0 : 1);
      const m = new MeshStandardNodeMaterial({ side: DoubleSide });
      const e = uv();
      const edge = min(min(e.x, e.x.oneMinus()).mul(2.7), min(e.y, e.y.oneMinus()).mul(3.4));
      // the sheet is dark, glossy glass; its cut edge carries the project's colour
      // the picture has the lower part of the sheet, the words all of it
      const low = (H - TOP) / H;
      const s = texture(fine)
        .rgb.add(
          texture(t, vec2(e.x, e.y.div(low).min(0.999))).rgb.mul(smoothstep(low, low - 0.002, e.y)),
        )
        .toVar();
      const hue = vec3(
        ...(q.colour.match(/\w\w/g)!.map((h) => (parseInt(h, 16) / 255) ** 2.2) as [
          number,
          number,
          number,
        ]),
      );
      const k = near.mul(0.7).add(0.8);
      m.colorNode = vec3(0.012, 0.016, 0.02);
      m.roughnessNode = float(0.12);
      m.metalnessNode = float(0);
      const strength = U.lamps.mul(-0.35).add(1.35);
      m.emissiveNode = s
        .mul(k)
        .mul(this.clear.oneMinus())
        .add(hue.mul(smoothstep(0.045, 0.012, edge)).mul(k.mul(1.25)))
        .mul(strength);
      const mesh = new Mesh(g, m);
      mesh.name = q.id;
      into.add(mesh);
      this.list.push(mesh);
      this.near.push(near);
      this.bin.push(m, t, fine);
      const ink = new Mesh(g);
      ink.frustumCulled = false; // or its shader would be built in mid-flight, when it first comes into view
      this.paper.add(ink);
      this.inks.push({ mesh: ink, light: s.mul(k).mul(strength) });
      this.faces.push({
        x: c.getContext('2d')!,
        t,
        art: ART[q.id] ?? layout,
        colour: q.colour,
      });
      this.draw(i, 3.1);
    });
    this.settle();
  }
  private words(x: Pen, q: Project): void {
    x.fillStyle = q.colour;
    x.font = '66px Federo';
    x.fillText(q.name, 36, 88);
    x.fillRect(36, 108, 74, 4);
    x.fillStyle = '#e8eef0';
    x.font = '27px "IBM Plex Sans"';
    const y = wrap(x, q.text, 36, 154, W - 72, 35);
    x.fillStyle = q.colour;
    x.font = '600 25px "IBM Plex Sans"';
    q.results.forEach((r, j) => x.fillText(r, 36, y + 14 + j * 34));
    if (!q.results.length) {
      x.globalAlpha = 0.85;
      x.font = '23px "IBM Plex Sans"';
      wrap(x, q.tags.join('  ·  '), 36, y + 14, W - 72, 32);
    }
  }
  private draw(i: number, t: number): void {
    const f = this.faces[i]!;
    const x = f.x;
    x.fillStyle = '#000';
    x.fillRect(0, 0, W, H - TOP);
    x.save();
    x.translate(0, 12);
    f.art(x, t + i * 1.7, f.colour);
    x.restore();
    f.t.needsUpdate = true;
  }
  /** Which panel stands in front, counted without end; between two whole numbers while the arc turns. */
  private spot = 0;
  private goal = 0;
  private speed = 0;
  private held = false;
  private alone = 0;
  calm = false;
  get front(): number {
    const n = this.list.length;
    return ((Math.round(this.goal) % n) + n) % n;
  }
  /** Puts every panel at its place on the arc. The one that leaves at one end folds down and rises again at the other. */
  private settle(): void {
    const n = this.list.length;
    this.list.forEach((m, i) => {
      const s = ((((i - this.spot + n / 2) % n) + n) % n) - n / 2;
      const p = this.place(s);
      const out = Math.min(1, Math.max(0, (Math.abs(s) - (n / 2 - 0.45)) / 0.45));
      const tall = Math.max(0.001, 1 - out * out);
      m.position.set(p.x, p.y - 1.7 * (1 - tall), p.z);
      m.scale.y = tall;
      m.lookAt(p.look[0], m.position.y, p.look[2]);
      this.near[i]!.value = Math.max(0, 1 - Math.abs(s));
      const ink = this.inks[i]!.mesh;
      ink.position.copy(m.position);
      ink.quaternion.copy(m.quaternion);
      ink.scale.copy(m.scale);
    });
  }
  /** Gives the sharp layer its material. `hidden` is 1 where something in the city stands in front of the pixel being drawn. */
  private dress(hidden: N): void {
    for (const { mesh, light } of this.inks) {
      const m = inkMaterial(light, hidden.oneMinus().mul(this.clear));
      mesh.material = m;
      this.bin.push(m);
    }
  }
  /** Whether the sharp layer is worth drawing from here; the glass takes the words over where it is not. */
  private visible(eye: Vector3, ahead: Vector3): boolean {
    this.away.copy(this.list[this.front]!.position).sub(eye);
    const k = Math.min(1, Math.max(0, (READ[1] - this.away.length()) / (READ[1] - READ[0])));
    const on = k > 0 && this.away.dot(ahead) > -8;
    this.clear.value = on ? k : 0;
    return on || this.warm;
  }
  step(by: number): void {
    this.goal = Math.round(this.goal) + by;
    this.alone = 0;
  }
  show(i: number): void {
    const n = this.list.length;
    let d = (i - this.front) % n;
    if (d > n / 2) d -= n;
    if (d < -n / 2) d += n;
    if (d) this.step(d);
    this.alone = 0;
  }
  /** Dragged by a share of one panel's width; `dt` is the time it took. */
  drag(by: number, dt: number): void {
    this.held = true;
    this.spot -= by;
    this.goal = this.spot;
    this.speed += (-by / Math.max(dt, 0.004) - this.speed) * 0.4;
    this.alone = 0;
  }
  drop(): void {
    if (!this.held) return;
    this.held = false;
    this.goal = Math.round(this.spot + Math.max(-2, Math.min(2, this.speed * 0.28)));
  }
  /** Left alone while somebody is there, it moves on to the next project now and then. */
  move(dt: number, watched: boolean): void {
    if (this.held) {
      this.settle();
      return;
    }
    this.alone = watched ? this.alone + dt : 0;
    if (this.alone > 9 && !this.calm) this.step(1);
    if (this.calm) {
      if (this.spot !== this.goal) {
        this.spot = this.goal;
        this.settle();
      }
      return;
    }
    const d = this.goal - this.spot;
    if (Math.abs(d) < 1e-4 && Math.abs(this.speed) < 1e-3) {
      if (d) {
        this.spot = this.goal;
        this.speed = 0;
        this.settle();
      }
      return;
    }
    const w = 5.2;
    const step = Math.min(dt, 0.05);
    this.speed += (w * w * d - 2 * w * this.speed) * step;
    this.spot += this.speed * step;
    this.settle();
  }
  /** Redraws one panel a frame, in turn: a dozen pictures a second each, for the price of one. */
  update(t: number): void {
    this.draw(this.turn, t);
    this.turn = (this.turn + 1) % this.faces.length;
  }
  dispose(): void {
    this.bin.forEach((b) => b.dispose());
  }
}
