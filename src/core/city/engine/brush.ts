// The day/night brush: the mouse drags a liquid through the page, and inside it the page shows its other time of day.
// It is a small fluid simulation (a velocity grid, and a finer grid of ink carried by it). The ink stands as a cone
// under the mouse and drains evenly, so its edge, where it is half deep, draws in from all sides: the head stays round,
// the tail tapers and pinches off into drops. That edge is traced into outlines, and the scene (brushPass.ts) and the
// overlay (ui/overlayTwin.ts) are both cut along the same ones.

/** How it looks and feels: these are the numbers to change. */
export const BRUSH = {
  /** px across while the mouse moves slowly */
  size: 105,
  /** how much wider a fast stroke is: 0.15 is 15% */
  swell: 0.15,
  /** seconds until the widest part has drained away */
  fade: 0.4,
  /** how far the liquid is thrown along and curls: 0 stays put … 1 lively */
  flow: 0.25,
  /** seconds the mouse can rest before it closes up */
  rest: 0.25,
  /** how long the film of wet glass stays behind the liquid, in fades (by day only) */
  film: 0.55,
};

/** velocity cells across the page; the ink has twice as many */
const CELLS = 88;
const PRESSURE_STEPS = 12;
/** px the grid reaches past the page on each side, so that the edge of the page is never an outline */
const MARGIN = 40;
/** px²: smaller drops are gone */
const DROP = 90;

export class Brush {
  /** no liquid: only the round under the mouse (reduced motion) */
  plain = false;
  /** the edge this frame: closed outlines in page px, [x0, y0, x1, y1, …]. A hole is an outline too (fill evenodd). */
  outlines: number[][] = [];
  /** the ink's grid: cells across and down, px a cell, and the depth of ink and of film (0.5 is the edge) */
  gw = 0;
  gh = 0;
  cell = 1;
  readonly margin = MARGIN;
  ink = new Float32Array(0);
  film = new Float32Array(0);

  private vw = 0;
  private vh = 0;
  private w = 0;
  private h = 0;
  private u = new Float32Array(0);
  private v = new Float32Array(0);
  private u2 = new Float32Array(0);
  private v2 = new Float32Array(0);
  private p = new Float32Array(0);
  private div = new Float32Array(0);
  private ink2 = new Float32Array(0);
  private next = new Int32Array(0);
  private mx = 0;
  private my = 0;
  private x = 0;
  private y = 0;
  private idle = Infinity;
  private open = 0;
  private wide = 0;
  private wet = false;

  /** the mouse is here, over something the brush may paint */
  move(x: number, y: number): void {
    if (this.open === 0) {
      this.x = x;
      this.y = y;
    }
    this.mx = x;
    this.my = y;
    this.idle = 0;
  }

  /** off the page, or over something to leave alone */
  lift(): void {
    this.idle = Infinity;
  }

  /** there is something to show */
  get active(): boolean {
    return this.wet;
  }

  private fit(w: number, h: number): void {
    if (w === this.w && h === this.h) return;
    this.w = w;
    this.h = h;
    const size = (w + 2 * MARGIN) / CELLS;
    this.vw = CELLS;
    this.vh = Math.ceil((h + 2 * MARGIN) / size);
    this.gw = this.vw * 2;
    this.gh = this.vh * 2;
    this.cell = size / 2;
    const n = this.vw * this.vh;
    const m = this.gw * this.gh;
    this.u = new Float32Array(n);
    this.v = new Float32Array(n);
    this.u2 = new Float32Array(n);
    this.v2 = new Float32Array(n);
    this.p = new Float32Array(n);
    this.div = new Float32Array(n);
    this.ink = new Float32Array(m);
    this.ink2 = new Float32Array(m);
    this.film = new Float32Array(m);
    this.next = new Int32Array(m * 2).fill(-1);
  }

  update(dt: number, w: number, h: number): void {
    const down = this.idle + dt < BRUSH.rest;
    this.idle += dt;
    if (!down && !this.wet) {
      this.open = 0;
      return;
    }
    this.fit(w, h);
    this.open = down ? Math.min(1, this.open + dt / 0.22) : Math.max(0, this.open - dt / 0.3);
    // the head stays round the mouse, with only a trace of weight
    const k = 1 - Math.exp(-dt * 45);
    const fromX = this.x;
    const fromY = this.y;
    this.x += (this.mx - this.x) * k;
    this.y += (this.my - this.y) * k;
    const vx = (this.x - fromX) / dt;
    const vy = (this.y - fromY) / dt;
    const speed = Math.hypot(vx, vy);
    const ease = this.open * this.open * (3 - 2 * this.open);
    this.wide += (Math.min(1, speed / 1800) - this.wide) * (1 - Math.exp(-dt * 7)); // evenly, or the edge ripples
    const r = (BRUSH.size / 2) * ease * (1 + BRUSH.swell * this.wide);

    if (this.plain) {
      this.ink.fill(0);
      this.film.fill(0);
    } else {
      this.flow(dt, vx, vy, speed, r);
      this.carry(dt);
    }
    if (r > 4)
      this.pour(this.plain ? this.x : fromX, this.plain ? this.y : fromY, this.x, this.y, r);
    this.trace();
  }

  // ---------- the water ----------
  private flow(dt: number, vx: number, vy: number, speed: number, r: number): void {
    const { vw, vh, u, v, u2, v2, p, div } = this;
    const size = this.cell * 2;
    // the mouse pushes the water round it along
    if (speed > 30 && r > 4) {
      const push = BRUSH.flow * Math.min(1, 2200 / speed);
      const cx = (this.x + MARGIN) / size - 0.5;
      const cy = (this.y + MARGIN) / size - 0.5;
      const reach = (r * 0.95) / size;
      const n = Math.ceil(reach * 2);
      const pull = Math.min(1, dt * 14);
      for (let j = Math.max(1, Math.floor(cy - n)); j <= Math.min(vh - 2, cy + n); j++) {
        for (let i = Math.max(1, Math.floor(cx - n)); i <= Math.min(vw - 2, cx + n); i++) {
          const b = Math.exp(-((i - cx) ** 2 + (j - cy) ** 2) / (reach * reach)) * pull;
          const a = j * vw + i;
          u[a] += (vx * push - u[a]) * b;
          v[a] += (vy * push - v[a]) * b;
        }
      }
    }
    // curls are kept from dying out (vorticity confinement)
    const curl = div;
    for (let j = 1; j < vh - 1; j++)
      for (let a = j * vw + 1; a < j * vw + vw - 1; a++)
        curl[a] = (v[a + 1] - v[a - 1] - u[a + vw] + u[a - vw]) / 2;
    const twist = 9 * BRUSH.flow * dt;
    for (let j = 2; j < vh - 2; j++) {
      for (let a = j * vw + 2; a < j * vw + vw - 2; a++) {
        const gx = Math.abs(curl[a + 1]) - Math.abs(curl[a - 1]);
        const gy = Math.abs(curl[a + vw]) - Math.abs(curl[a - vw]);
        const l = Math.sqrt(gx * gx + gy * gy) + 1e-3;
        u[a] += (gy / l) * curl[a] * twist;
        v[a] -= (gx / l) * curl[a] * twist;
      }
    }
    // it doesn't pile up: push back against the pressure
    for (let j = 1; j < vh - 1; j++)
      for (let a = j * vw + 1; a < j * vw + vw - 1; a++)
        div[a] = (u[a + 1] - u[a - 1] + v[a + vw] - v[a - vw]) / 2;
    for (let s = 0; s < PRESSURE_STEPS; s++)
      for (let j = 1; j < vh - 1; j++)
        for (let a = j * vw + 1; a < j * vw + vw - 1; a++)
          p[a] = (p[a - 1] + p[a + 1] + p[a - vw] + p[a + vw] - div[a]) / 4;
    const calm = Math.exp(-dt * 2.4);
    for (let j = 1; j < vh - 1; j++) {
      for (let a = j * vw + 1; a < j * vw + vw - 1; a++) {
        u[a] = (u[a] - (p[a + 1] - p[a - 1]) / 2) * calm;
        v[a] = (v[a] - (p[a + vw] - p[a - vw]) / 2) * calm;
      }
    }
    // and carries itself
    const back = dt / size;
    for (let j = 1; j < vh - 1; j++) {
      for (let i = 1; i < vw - 1; i++) {
        const a = j * vw + i;
        const x = Math.max(0.5, Math.min(vw - 1.5, i - u[a] * back));
        const y = Math.max(0.5, Math.min(vh - 1.5, j - v[a] * back));
        const x0 = x | 0;
        const y0 = y | 0;
        const fx = x - x0;
        const fy = y - y0;
        const c = y0 * vw + x0;
        u2[a] =
          (u[c] * (1 - fx) + u[c + 1] * fx) * (1 - fy) +
          (u[c + vw] * (1 - fx) + u[c + vw + 1] * fx) * fy;
        v2[a] =
          (v[c] * (1 - fx) + v[c + 1] * fx) * (1 - fy) +
          (v[c + vw] * (1 - fx) + v[c + vw + 1] * fx) * fy;
      }
    }
    this.u = u2;
    this.v = v2;
    this.u2 = u;
    this.v2 = v;
  }

  /** The ink goes where the water goes, and drains. */
  private carry(dt: number): void {
    const { gw, gh, vw, ink, ink2, film, u, v } = this;
    const back = dt / this.cell;
    const drain = (0.5 * dt) / BRUSH.fade;
    const dry = drain / (1 + BRUSH.film);
    for (let j = 1; j < gh - 1; j++) {
      const y2 = j / 2 - 0.25;
      const j0 = y2 | 0;
      const ty = y2 - j0;
      for (let i = 1; i < gw - 1; i++) {
        const a = j * gw + i;
        const x2 = i / 2 - 0.25;
        const b = j0 * vw + (x2 | 0);
        const tx = x2 - (x2 | 0);
        const du =
          (u[b] * (1 - tx) + u[b + 1] * tx) * (1 - ty) +
          (u[b + vw] * (1 - tx) + u[b + vw + 1] * tx) * ty;
        const dv =
          (v[b] * (1 - tx) + v[b + 1] * tx) * (1 - ty) +
          (v[b + vw] * (1 - tx) + v[b + vw + 1] * tx) * ty;
        const x = Math.max(0, Math.min(gw - 1.01, i - du * back));
        const y = Math.max(0, Math.min(gh - 1.01, j - dv * back));
        const x0 = x | 0;
        const y0 = y | 0;
        const fx = x - x0;
        const fy = y - y0;
        const c = y0 * gw + x0;
        const d =
          (ink[c] * (1 - fx) + ink[c + 1] * fx) * (1 - fy) +
          (ink[c + gw] * (1 - fx) + ink[c + gw + 1] * fx) * fy -
          drain;
        ink2[a] = d > 0 ? d : 0;
        const f = film[a] - dry;
        film[a] = f > ink2[a] ? f : ink2[a];
      }
    }
    this.ink = ink2;
    this.ink2 = ink;
  }

  /** A cone of ink along the mouse's path: half deep at r, nothing at 2r. */
  private pour(x0: number, y0: number, x1: number, y1: number, r: number): void {
    const { gw, gh, cell, ink, film } = this;
    const dx = x1 - x0;
    const dy = y1 - y0;
    const l2 = dx * dx + dy * dy || 1;
    const at = (v: number) => (v + MARGIN) / cell - 0.5;
    for (
      let j = Math.max(1, Math.floor(at(Math.min(y0, y1) - 2 * r)));
      j <= Math.min(gh - 2, at(Math.max(y0, y1) + 2 * r));
      j++
    ) {
      const py = (j + 0.5) * cell - MARGIN;
      for (
        let i = Math.max(1, Math.floor(at(Math.min(x0, x1) - 2 * r)));
        i <= Math.min(gw - 2, at(Math.max(x0, x1) + 2 * r));
        i++
      ) {
        const px = (i + 0.5) * cell - MARGIN;
        const t = Math.max(0, Math.min(1, ((px - x0) * dx + (py - y0) * dy) / l2));
        const d = 1 - (0.5 * Math.hypot(px - x0 - dx * t, py - y0 - dy * t)) / r;
        const a = j * gw + i;
        if (d > ink[a]) ink[a] = d;
        if (d > film[a]) film[a] = d;
      }
    }
  }

  // ---------- its edge ----------
  /** Marching squares: from each crossing of the edge with the grid to the next, the ink always on the same side. */
  private trace(): void {
    const { gw, gh, ink, film, next, cell } = this;
    const E = 0.5;
    const V = gw * gh; // the crossings on cells' left sides come after those on their top sides
    const starts: number[] = [];
    let wet = false;
    const join = (from: number, to: number) => {
      next[from] = to;
      starts.push(from);
    };
    for (let j = 0; j < gh - 1; j++) {
      for (let a = j * gw; a < j * gw + gw - 1; a++) {
        if (film[a] > 0.45) wet = true;
        const kind =
          (ink[a] > E ? 8 : 0) |
          (ink[a + 1] > E ? 4 : 0) |
          (ink[a + gw + 1] > E ? 2 : 0) |
          (ink[a + gw] > E ? 1 : 0);
        if (kind === 0 || kind === 15) continue;
        const top = a;
        const bottom = a + gw;
        const left = V + a;
        const right = V + a + 1;
        if (kind === 5) {
          join(left, top);
          join(right, bottom);
        } else if (kind === 10) {
          join(top, right);
          join(bottom, left);
        } else if (kind === 1) join(left, bottom);
        else if (kind === 2) join(bottom, right);
        else if (kind === 3) join(left, right);
        else if (kind === 4) join(right, top);
        else if (kind === 6) join(bottom, top);
        else if (kind === 7) join(left, top);
        else if (kind === 8) join(top, left);
        else if (kind === 9) join(top, bottom);
        else if (kind === 11) join(top, right);
        else if (kind === 12) join(right, left);
        else if (kind === 13) join(right, bottom);
        else join(bottom, left);
      }
    }
    this.wet = wet;
    this.outlines = [];
    for (const s of starts) {
      if (next[s] < 0) continue;
      const line: number[] = [];
      for (let e = s; next[e] >= 0;) {
        const a = e < V ? e : e - V;
        const b = e < V ? a + 1 : a + gw;
        const t = (E - ink[a]) / (ink[b] - ink[a]);
        line.push(
          ((a % gw) + (e < V ? t : 0) + 0.5) * cell - MARGIN,
          (Math.floor(a / gw) + (e < V ? 0 : t) + 0.5) * cell - MARGIN,
        );
        const to = next[e];
        next[e] = -1;
        e = to;
      }
      const n = line.length;
      let area = 0;
      for (let i = 0; i < n; i += 2)
        area += line[i] * line[(i + 3) % n] - line[(i + 2) % n] * line[i + 1];
      if (n < 8 || Math.abs(area) / 2 < DROP) continue;
      // the grid's own steps, smoothed out
      this.outlines.push(
        line.map((v, i) => (line[(i + n - 2) % n] + 2 * v + line[(i + 2) % n]) / 4),
      );
    }
  }
}
