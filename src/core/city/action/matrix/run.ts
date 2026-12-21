// Runs one matrix key live on a canvas that overhangs its button by MARGIN on every side (room for the glow).
// The key is drawn at the reference's own size (96 px tall); where its container is narrower, the whole key
// (button and drawing) is scaled down uniformly, as the reference scales its stage, never re-proportioned.
// It draws only while something moves: the hover easing in or out, or a press playing; at rest it is one still.
import { buildKey, KEY_H, keyWidth, LABEL_PX, labelWidth } from './build';
import { drawKey, FERRO, sdKey, type Key, type Palette } from './key';
import { cl } from './math';
import { PRESS_LOCK, settled } from './timeline';

/** px the canvas reaches past its button on each side */
export const MARGIN = 24;
/** the key on the site is the reference's, scaled down whole: 96 px tall becomes about 58 */
export const KEY_SCALE = 0.6;
/** prefers-reduced-motion, read live */
export const still = matchMedia('(prefers-reduced-motion: reduce)');

/** the width inside an element's padding: the room a child has */
const contentWidth = (el: HTMLElement | null) => {
  if (!el) return 0;
  const st = getComputedStyle(el);
  return el.clientWidth - parseFloat(st.paddingLeft) - parseFloat(st.paddingRight);
};

export interface MatrixKey {
  /** the dot label */
  setLabel(label: string): void;
  /** keyboard focus aims the rain at the middle */
  setFocus(on: boolean): void;
  /** plays a press that decodes `first` (then `second`), `rate` times as fast; false while the last one still plays */
  press(first: string, second?: string, rate?: number): boolean;
  dispose(): void;
}

interface Options {
  label: string;
  palette?: Palette;
  /** prefers-reduced-motion: the rain stands still and a press shows its decoded word at once */
  still?: () => boolean;
}

export function runMatrixKey(host: HTMLElement, cv: HTMLCanvasElement, opts: Options): MatrixKey {
  const ctx = cv.getContext('2d');
  const P = opts.palette ?? FERRO;
  const still = opts.still ?? (() => false);
  let label = opts.label;
  let key: Key | null = null;
  let dpr = 1;
  let scale = 1;
  let alive = true;
  let raf = 0;
  let last = 0;
  let calm = 0; // the frozen clock under reduced motion
  const S = {
    cx: -999,
    cy: -999,
    h: 0,
    aim: 0,
    pressT: -99,
    rate: 1,
    first: '',
    second: undefined as string | undefined,
  };
  let focus = false;
  const family = () => getComputedStyle(cv).fontFamily || 'sans-serif';
  const now = () => performance.now() / 1000;

  const build = () => {
    if (!ctx) return;
    // in capitals, as the reference's DEPLOY: small letters break up on the 6 px grid (owner, 2026-12-21)
    const text = label.toUpperCase();
    const w = keyWidth(labelWidth(text, family()));
    const room = contentWidth(host.parentElement) || w;
    scale = Math.min(KEY_SCALE, room / w);
    host.style.width = `${w * scale}px`;
    host.style.height = `${KEY_H * scale}px`;
    const cw = (w + 2 * MARGIN) * scale;
    const ch = (KEY_H + 2 * MARGIN) * scale;
    Object.assign(cv.style, {
      left: `${-MARGIN * scale}px`,
      top: `${-MARGIN * scale}px`,
      width: `${cw}px`,
      height: `${ch}px`,
    });
    dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = Math.round(cw * dpr);
    cv.height = Math.round(ch * dpr);
    // the rain and the decode keep the reference's on-screen size however small the key is shown
    key = buildKey(text, family(), MARGIN, MARGIN, w, 1 / scale);
    paint();
  };

  // seconds into the press, on its own (sped-up) clock
  const since = (t: number) => (t - S.pressT) * S.rate;
  const elapsed = (t: number) => (since(t) < PRESS_LOCK ? since(t) : -1);
  const frame = (t: number) => {
    if (!ctx || !key) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, cv.width, cv.height);
    ctx.setTransform(dpr * scale, 0, 0, dpr * scale, 0, 0);
    const calmNow = still();
    const e = calmNow ? (t - S.pressT < 1.6 ? settled(S.first, S.second) + 0.1 : -1) : elapsed(t);
    drawKey(
      ctx,
      key,
      { t: calmNow ? calm : t, h: S.h, cx: S.cx, cy: S.cy, e },
      P,
      S.first,
      S.second,
    );
  };
  const tick = () => {
    raf = 0;
    if (!alive) return;
    const t = now();
    const dt = Math.min(0.05, t - last);
    last = t;
    const target = focus ? 1 : S.aim;
    S.h += (target - S.h) * (1 - Math.exp(-dt * 9));
    if (Math.abs(target - S.h) < 0.002) S.h = target;
    frame(t);
    const pressing = still() ? t - S.pressT < 1.7 : since(t) < PRESS_LOCK;
    if (pressing || S.h !== target || (S.h > 0 && !still())) paint();
  };
  // one frame now, and more while anything moves
  function paint() {
    if (raf || !alive) return;
    last = last || now();
    raf = requestAnimationFrame(tick);
  }

  const local = (ev: PointerEvent) => {
    const r = cv.getBoundingClientRect();
    return [(ev.clientX - r.left) / scale, (ev.clientY - r.top) / scale] as const;
  };
  const move = (ev: PointerEvent) => {
    [S.cx, S.cy] = local(ev);
    S.aim = key ? cl(1 - sdKey(key, S.cx, S.cy) / 50) : 0;
    paint();
  };
  const leave = () => {
    S.aim = 0;
    paint();
  };
  host.addEventListener('pointermove', move);
  host.addEventListener('pointerleave', leave);

  // the room the key has decides its scale
  const ro = new ResizeObserver(build);
  if (host.parentElement) ro.observe(host.parentElement);
  // the label is cut from the font, so build again once it has loaded
  void document.fonts
    ?.load(`600 ${LABEL_PX}px ${family()}`)
    .catch(() => undefined)
    .then(() => alive && build());
  build();

  return {
    setLabel(next) {
      if (next === label) return;
      label = next;
      build();
    },
    setFocus(on) {
      focus = on;
      if (on && key) {
        S.cx = key.x + key.w / 2;
        S.cy = key.y + key.h / 2;
      }
      paint();
    },
    press(first, second, rate = 1) {
      const t = now();
      if (since(t) < PRESS_LOCK) return false;
      S.pressT = t;
      S.rate = rate;
      S.first = first;
      S.second = second && second !== first ? second : undefined;
      calm = t;
      paint();
      return true;
    },
    dispose() {
      alive = false;
      cancelAnimationFrame(raf);
      ro.disconnect();
      host.removeEventListener('pointermove', move);
      host.removeEventListener('pointerleave', leave);
    },
  };
}
