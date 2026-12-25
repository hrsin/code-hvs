import {
  CanvasTexture,
  LinearFilter,
  Mesh,
  MeshStandardNodeMaterial,
  PlaneGeometry,
  SRGBColorSpace,
  type Group,
} from 'three/webgpu';
import { T } from '../../engine/tsl';
import { sweep } from './panel-art';
const { texture, vec3, float } = T;
type Pen = CanvasRenderingContext2D;
/** What the three monitors on the desk show. All of it is made up, and each says so. */
const h = (i: number, k = 0): number => {
  const v = Math.sin(i * 91.7 + k * 47.3) * 43758.5453;
  return v - Math.floor(v);
};
const hex = (v: number, n: number) =>
  Math.floor(v * 16 ** n)
    .toString(16)
    .toUpperCase()
    .padStart(n, '0');
const tag = (x: Pen, w: number, c: string): void => {
  x.font = '600 19px "IBM Plex Mono", monospace';
  const s = 'SIMULATION';
  const m = x.measureText(s).width + 18;
  x.fillStyle = c;
  x.fillRect(w - m - 12, 10, m, 27);
  x.fillStyle = '#0b0f12';
  x.fillText(s, w - m - 3, 30);
};
/** Frames of a car's data bus, scrolling, with two traces beside them. */
function bus(x: Pen, w: number, H: number, t: number): void {
  x.fillStyle = '#0a1013';
  x.fillRect(0, 0, w, H);
  x.fillStyle = '#132026';
  x.fillRect(0, 0, w, 46);
  x.fillStyle = '#8fd6c4';
  x.font = '600 22px "IBM Plex Mono", monospace';
  x.fillText('CAN LOG', 18, 31);
  x.font = '19px "IBM Plex Mono", monospace';
  const n = Math.floor(t * 9);
  const row = 25;
  const rows = Math.floor((H - 60) / row);
  for (let i = 0; i < rows; i++) {
    const k = n - rows + i;
    const id = 0x100 + Math.floor(h(k) * 24) * 16;
    const y = 74 + i * row;
    x.fillStyle = 'rgba(160,190,196,.5)';
    x.fillText((k * 0.0104 + 40).toFixed(3), 18, y);
    x.fillStyle = '#ffcf7a';
    x.fillText(id.toString(16).toUpperCase(), 118, y);
    x.fillStyle = i === rows - 1 ? '#fff' : '#b9d3cf';
    x.fillText(Array.from({ length: 8 }, (_, j) => hex(h(k, j + 3), 2)).join(' '), 178, y);
  }
  const X = w * 0.6;
  const W = w * 0.37;
  for (const [j, c, name] of [
    [0, '#7fe0c0', 'wheel speed'],
    [1, '#ff8a6a', 'pack current'],
    [2, '#8fb6ff', 'steer angle'],
  ] as const) {
    const y0 = 66 + (j * (H - 80)) / 3;
    const hh = (H - 80) / 3 - 16;
    x.strokeStyle = 'rgba(255,255,255,.12)';
    x.strokeRect(X, y0, W, hh);
    x.fillStyle = c;
    x.font = '15px "IBM Plex Mono", monospace';
    x.fillText(name, X + 8, y0 + 18);
    x.strokeStyle = c;
    x.lineWidth = 2;
    x.beginPath();
    for (let i = 0; i <= 90; i++) {
      const u = i / 90 + t * 0.14;
      const v =
        0.5 +
        0.26 * Math.sin(u * 9 + j * 2) +
        0.12 * Math.sin(u * 27 + j) +
        0.05 * (h(Math.floor(u * 90)) - 0.5);
      if (i) x.lineTo(X + (i / 90) * W, y0 + hh - v * hh * 0.8);
      else x.moveTo(X, y0 + hh - v * hh * 0.8);
    }
    x.stroke();
    x.lineWidth = 1;
  }
  tag(x, w, '#8fd6c4');
}
function scan(x: Pen, w: number, H: number, t: number): void {
  x.fillStyle = '#0a0d12';
  x.fillRect(0, 0, w, H);
  x.save();
  x.translate((w - 540 * 1.12) / 2, 34);
  x.scale(1.12, 1.12);
  sweep(x, t, '#ff6b5e');
  x.restore();
  x.fillStyle = '#ff9d92';
  x.font = '600 20px "IBM Plex Mono", monospace';
  x.fillText('LIDAR SWEEP', 16, 30);
  tag(x, w, '#ff9d92');
}
/** A firmware build that compiles, links, and starts again. */
function build(x: Pen, w: number, H: number, t: number): void {
  x.fillStyle = '#0d0f14';
  x.fillRect(0, 0, w, H);
  x.font = '18px "IBM Plex Mono", monospace';
  const F = [
    'startup',
    'clock',
    'can_rx',
    'can_tx',
    'adc_dma',
    'filters',
    'telemetry',
    'logger',
    'usb_cdc',
    'radio',
    'watchdog',
    'faults',
    'tasks',
    'main',
  ];
  const c = (t * 1.6) % 24;
  const n = Math.min(F.length, Math.floor(c));
  const L: [string, string][] = [['#8a93a5', '$ make -j8 firmware']];
  for (let i = 0; i < n; i++) {
    L.push([
      '#b7c0d2',
      `[${String(Math.round(((i + 1) / F.length) * 100)).padStart(3)}%] cc  ${F[i]}.c`,
    ]);
  }
  if (n === F.length) {
    if (c > 15) L.push(['#b7c0d2', '       ld  firmware.elf']);
    if (c > 17) L.push(['#8fe0a0', 'build finished, 0 warnings']);
    if (c > 18.5) L.push(['#8a93a5', `$ ${Math.floor(t * 2) % 2 ? '_' : ''}`]);
  }
  const row = 24;
  const max = Math.floor((H - 60) / row);
  L.slice(-max).forEach(([col, s], i) => {
    x.fillStyle = col;
    x.fillText(s, 16, 68 + i * row);
  });
  x.fillStyle = '#1b2430';
  x.fillRect(16, H - 18, w - 32, 7);
  x.fillStyle = '#8fe0a0';
  x.fillRect(16, H - 18, (w - 32) * Math.min(1, c / 17), 7);
  x.fillStyle = '#c3a6ff';
  x.font = '600 20px "IBM Plex Mono", monospace';
  x.fillText('BUILD LOG', 16, 30);
  tag(x, w, '#c3a6ff');
}
/** Places the lit faces of the monitors and keeps them running. */
export class Screens {
  private f: {
    x: Pen;
    t: CanvasTexture;
    w: number;
    h: number;
    draw: (x: Pen, w: number, h: number, t: number) => void;
  }[] = [];
  private bin: { dispose(): void }[] = [];
  private turn = 0;
  add(
    into: Group,
    kind: 'bus' | 'scan' | 'build',
    w: number,
    tall: number,
    place: (m: Mesh) => void,
  ): void {
    const c = document.createElement('canvas');
    const W = Math.round(w * 760);
    const H = Math.round(tall * 760);
    c.width = W;
    c.height = H;
    const t = new CanvasTexture(c);
    t.colorSpace = SRGBColorSpace;
    t.generateMipmaps = false;
    t.minFilter = LinearFilter;
    t.anisotropy = 4;
    const m = new MeshStandardNodeMaterial();
    const g = new PlaneGeometry(w, tall);
    m.colorNode = vec3(0.01, 0.012, 0.014);
    m.roughnessNode = float(0.08);
    m.aoNode = float(0.16);
    m.metalnessNode = float(0);
    m.emissiveNode = texture(t).rgb.mul(1.15);
    const q = new Mesh(g, m);
    place(q);
    into.add(q);
    this.bin.push(t, m, g);
    this.f.push({ x: c.getContext('2d')!, t, w: W, h: H, draw: { bus, scan, build }[kind] });
    this.paint(this.f.length - 1, 12);
  }
  private paint(i: number, t: number): void {
    const f = this.f[i]!;
    f.draw(f.x, f.w, f.h, t);
    f.t.needsUpdate = true;
  }
  update(t: number): void {
    this.paint(this.turn, t + 12);
    this.turn = (this.turn + 1) % this.f.length;
  }
  dispose(): void {
    this.bin.forEach((b) => b.dispose());
  }
}
