import type { Project } from '../showcase/content';
import { drawWall, type Hung } from './drawWall';
import {
  PITCH,
  measureRoom,
  offset,
  standingAt,
  stretch,
  takesWheel,
  within,
  type Room,
} from './room';
import { hang, refresh } from './hang';

export interface WallOptions {
  projects: readonly Project[];
  /** The projects on the wall, and the one to start at. */
  shown: readonly Project[];
  start: Project;
  /** Nothing moves by itself, and steps are at once. */
  still: () => boolean;
  day: () => boolean;
  /** The page is at its top: further down, the wheel is the page's. */
  atTop: () => boolean;
  /** Another project has come to the middle. */
  onMiddle: (project: Project) => void;
  /** The middle one was clicked. */
  onOpen: (project: Project) => void;
}

export interface Wall {
  step: (by: number) => void;
  goTo: (project: Project) => void;
  show: (projects: readonly Project[]) => void;
  /** Where the middle screen is in the window. */
  middle: () => DOMRect;
  /** Draws again, for another time of day. */
  redraw: () => void;
  dispose: () => void;
}

const SLOP = 5; // px a press may move and still be a click
const LIVE_MS = 32; // the middle drawing runs at about 30 a second

/** The projects as screens round the inside of a round room. Drag, wheel or click to move along it. */
export function createWall(cv: HTMLCanvasElement, opts: WallOptions): Wall {
  const ctx = cv.getContext('2d')!;
  const all: Hung[] = opts.projects.map(hang);
  const pick = (ps: readonly Project[]) => all.filter((h) => ps.includes(h.project));
  let list = pick(opts.shown);
  let room: Room | null = null;
  let scale = 1;
  let pos = Math.max(
    0,
    list.findIndex((h) => h.project === opts.start),
  );
  let aim = pos;
  let told: Project | null = null;
  let held: { x: number; aim: number; speed: number; moved: boolean } | null = null;
  let snap = 0;
  let raf = 0;
  let before = 0;
  let tick = 0;
  let stale = true;
  let seen = true;
  for (const h of list) h.light = 1;

  const tell = () => {
    const now = list[standingAt(pos, list.length)]?.project;
    if (now && now !== told) opts.onMiddle((told = now));
  };
  const frame = (now: number) => {
    raf = 0;
    if (!room) return;
    const calm = opts.still();
    // Not capped: the easing cannot overshoot, and a cap makes the wall slower on a slow machine,
    // so a click on the screen in the middle still finds it moving (ADR-087).
    const dt = before ? (now - before) / 1000 : 0.016;
    before = now;
    const ease = calm ? 1 : 1 - Math.exp(-8 * dt);
    const moving = Math.abs(aim - pos) > 0.0005 || list.some((h) => h.light < 0.995);
    pos = moving ? pos + (aim - pos) * ease : aim;
    for (const h of list) h.light = moving ? h.light + (1 - h.light) * ease : 1;
    if (!calm && now - tick > LIVE_MS) {
      const h = list[standingAt(pos, list.length)]!;
      h.time += Math.min(0.1, (now - tick) / 1000);
      tick = now;
      refresh(h); // only the one in the middle is live
      stale = true;
    }
    if (moving || stale) drawWall(ctx, room, list, pos, scale, opts.day());
    stale = false;
    tell();
    if (seen && (moving || !calm)) wake();
    else before = 0;
  };
  const wake = () => void (raf ||= requestAnimationFrame(frame));
  const redraw = () => {
    stale = true;
    wake();
  };
  const go = (k: number) => {
    aim = within(k, list.length);
    wake();
  };

  const size = new ResizeObserver(() => {
    const { clientWidth: w, clientHeight: h } = cv;
    if (!w || !h) return;
    scale = Math.min(1.5, devicePixelRatio || 1);
    cv.width = Math.round(w * scale);
    cv.height = Math.round(h * scale);
    room = measureRoom(cv.width, cv.height, scale);
    redraw();
  });
  size.observe(cv);
  const view = new IntersectionObserver((entries) => {
    seen = entries.at(-1)!.isIntersecting;
    if (seen) redraw();
  });
  view.observe(cv);
  let gone = false;
  void document.fonts?.ready.then(() => {
    if (gone) return;
    all.forEach(refresh); // some drawings have words in them
    redraw();
  });

  const under = (e: PointerEvent) => {
    if (!room) return null;
    const box = cv.getBoundingClientRect();
    const x = Math.floor((e.clientX - box.left) * scale);
    const y = (e.clientY - box.top) * scale;
    const u = room.along[x];
    if (u === undefined || Math.abs(y - room.middle) > (room.height * room.near[x]!) / 2)
      return null;
    for (const [i, h] of list.entries()) {
      const away = offset(i, pos, list.length);
      if (Math.abs(u - away * PITCH) < 0.5) return { project: h.project, away };
    }
    return null;
  };
  const down = (e: PointerEvent) => {
    if (e.button === 0) held = { x: e.clientX, aim, speed: 0, moved: false };
  };
  const move = (e: PointerEvent) => {
    if (!held || !room) {
      if (e.pointerType === 'mouse') cv.dataset.over = String(!!under(e));
      return;
    }
    const dx = e.clientX - held.x;
    if (!held.moved) {
      if (Math.abs(dx) < SLOP) return;
      held.moved = true;
      cv.setPointerCapture(e.pointerId);
      cv.dataset.held = 'true';
    }
    const next = stretch(held.aim - (dx * scale) / (room.width * PITCH), list.length);
    held.speed = next - aim;
    aim = next;
    wake();
  };
  const up = (e: PointerEvent) => {
    const h = held;
    held = null;
    delete cv.dataset.held;
    if (!h) return;
    // a flick carries on to the next one
    if (h.moved) return go(Math.round(aim + Math.max(-0.6, Math.min(0.6, h.speed * 8))));
    const hit = e.type === 'pointerup' ? under(e) : null;
    if (!hit) return;
    if (Math.abs(hit.away) < 0.4) opts.onOpen(hit.project);
    else go(Math.round(pos + hit.away));
  };
  const wheel = (e: WheelEvent) => {
    if (e.ctrlKey) return; // zooming the page
    const side = Math.abs(e.deltaX) > Math.abs(e.deltaY);
    const d = (side ? e.deltaX : e.deltaY) * (e.deltaMode === 1 ? 33 : 1);
    if (!side && (!opts.atTop() || !takesWheel(d, aim, list.length))) return;
    e.preventDefault();
    aim = within(aim + Math.max(-0.5, Math.min(0.5, d / 260)), list.length);
    wake();
    clearTimeout(snap);
    snap = window.setTimeout(() => go(Math.round(aim)), 150);
  };
  cv.addEventListener('pointerdown', down);
  cv.addEventListener('pointermove', move);
  cv.addEventListener('pointerup', up);
  cv.addEventListener('pointercancel', up);
  cv.addEventListener('wheel', wheel, { passive: false });
  tell();

  return {
    step: (by) => go(Math.round(aim) + by),
    goTo: (project) => {
      const i = list.findIndex((h) => h.project === project);
      if (i >= 0) go(Math.round(aim + offset(i, Math.round(aim), list.length)));
    },
    show: (projects) => {
      clearTimeout(snap);
      const was = list[standingAt(aim, list.length)]?.project;
      list = pick(projects);
      for (const h of list) h.light = opts.still() ? 1 : 0.15; // they come on afresh
      pos = aim = Math.max(
        0,
        list.findIndex((h) => h.project === was),
      );
      told = null;
      tell();
      redraw();
    },
    middle: () => {
      const box = cv.getBoundingClientRect();
      if (!room) return box;
      const w = room.width / scale;
      const h = room.height / scale;
      return new DOMRect(
        box.left + (box.width - w) / 2,
        box.top + room.middle / scale - h / 2,
        w,
        h,
      );
    },
    redraw,
    dispose: () => {
      gone = true;
      cancelAnimationFrame(raf);
      clearTimeout(snap);
      size.disconnect();
      view.disconnect();
      cv.removeEventListener('pointerdown', down);
      cv.removeEventListener('pointermove', move);
      cv.removeEventListener('pointerup', up);
      cv.removeEventListener('pointercancel', up);
      cv.removeEventListener('wheel', wheel);
    },
  };
}
