/**
 * Landing-page scroll ↔ camera binding (Brief §7.2 "scroll dolly", §8.3). Framework-free.
 *
 * Each landing section owns a waypoint (hero → projects → experience → skills → contact). Scroll
 * position maps to a path progress 0–1 that is piecewise linear between per-section "hold" zones:
 * while a section fills the viewport the camera rests on its waypoint (a short camera pin), and
 * between sections it glides along the spline. A damped follower smooths keyboard / native jumps.
 *
 * Modes
 * - 'scrub': one ScrollTrigger over the page feeds `scrubPath(progress)`; fully reversible.
 * - 'cut' (reduced motion, or no scene): an IntersectionObserver on the viewport's centre line
 *   reports the active section; the caller cuts the camera (no scrubbing).
 * Either way `onWaypoint(name)` fires whenever the nearest waypoint changes.
 */
import type { Cleanup } from '../behaviors/types';
import type { WaypointName } from '../scene/types';
import { cancelFrame, requestFrame } from '../utils/raf';

export interface ScrollSection {
  name: WaypointName;
  el: HTMLElement;
}

/** Scroll offsets (px) between which a section's waypoint is held. */
export interface Anchor {
  start: number;
  end: number;
}

/** Hold zones from section boxes (document offsets). Clamped to the scroll range, monotonic. */
export function buildAnchors(
  boxes: readonly { top: number; height: number }[],
  viewport: number,
  maxScroll: number,
): Anchor[] {
  const out: Anchor[] = [];
  let floor = 0;
  for (const { top, height } of boxes) {
    const slack = (height - viewport) / 2;
    // Shorter than the viewport: a single point (section centred). Taller: from its top reaching
    // the top until its bottom reaches the bottom.
    const rawStart = top + Math.min(0, slack);
    const rawEnd = top + Math.max(height - viewport, slack);
    const start = Math.min(Math.max(rawStart, floor), maxScroll);
    const end = Math.min(Math.max(rawEnd, start), maxScroll);
    out.push({ start, end });
    floor = end;
  }
  return out;
}

/** Scroll offset → path progress 0–1 through the anchors (holds inside zones, linear between). */
export function pathProgress(y: number, anchors: readonly Anchor[]): number {
  const last = anchors.length - 1;
  if (last < 1) return 0;
  for (let i = 0; i <= last; i++) {
    const a = anchors[i] as Anchor;
    if (y <= a.end) {
      if (y >= a.start || i === 0) return i / last;
      const prev = anchors[i - 1] as Anchor;
      const span = a.start - prev.end;
      const t = span > 0 ? (y - prev.end) / span : 1;
      return (i - 1 + t) / last;
    }
  }
  return 1;
}

/** Index of the waypoint nearest a path progress. */
export const nearestIndex = (progress: number, count: number): number =>
  Math.round(Math.min(1, Math.max(0, progress)) * Math.max(count - 1, 0));

export interface ScrollDriver {
  /** Current scroll offset. */
  scroll(): number;
  /** Viewport height and maximum scroll offset. */
  metrics(): { viewport: number; maxScroll: number };
  /** Subscribe to scroll updates and layout refreshes; returns an unsubscribe. */
  listen(onScroll: () => void, onRefresh: () => void): Cleanup;
}

export interface ScrollSceneOptions {
  sections: readonly ScrollSection[];
  mode: 'scrub' | 'cut';
  /** Called with the path progress in scrub mode (the scene may mount later: look it up). */
  scrub: (progress: number) => void;
  /** Called when the nearest waypoint changes (both modes), and once at start. */
  onWaypoint: (name: WaypointName, initial: boolean) => void;
  /** Smoothing rate (1/s) of the damped follower; 0 disables smoothing. */
  smoothing?: number;
  driver: ScrollDriver;
}

export interface ScrollScene {
  /** The waypoint for the current scroll position. */
  current(): WaypointName;
  destroy: Cleanup;
}

export function createScrollScene(opts: ScrollSceneOptions): ScrollScene {
  const { sections, driver } = opts;
  const names = sections.map((s) => s.name);
  const first = names[0] ?? 'hero';
  let anchors: Anchor[] = [];
  let dirty = true;
  let active: WaypointName | null = null;
  let destroyed = false;

  const measure = () => {
    const { viewport, maxScroll } = driver.metrics();
    const y = driver.scroll();
    const boxes = sections.map(({ el }) => {
      // A pinned section (GSAP pin) is fixed while active; its spacer holds the real extent,
      // including the pinned scroll distance, which then becomes the section's hold zone.
      const parent = el.parentElement;
      const box = parent?.classList.contains('pin-spacer') ? parent : el;
      const r = box.getBoundingClientRect();
      return { top: r.top + y, height: r.height };
    });
    anchors = buildAnchors(boxes, viewport, maxScroll);
    dirty = false;
  };
  const target = () => {
    if (dirty) measure();
    return pathProgress(driver.scroll(), anchors);
  };
  const report = (name: WaypointName, initial = false) => {
    if (name === active) return;
    active = name;
    opts.onWaypoint(name, initial);
  };

  // Damped follower: frame-rate independent, same shape as the camera's look damping.
  const rate = opts.smoothing ?? 12;
  let shown = target();
  let goal = shown;
  let frame = 0;
  let last = 0;
  const step = (now: number) => {
    const dt = last ? Math.min((now - last) / 1000, 0.1) : 1 / 60;
    last = now;
    shown += (goal - shown) * (1 - Math.exp(-rate * dt));
    if (Math.abs(goal - shown) < 1e-4) shown = goal;
    opts.scrub(shown);
    frame = shown === goal ? 0 : requestFrame(step);
    if (!frame) last = 0;
  };

  const onScroll = () => {
    // Cut mode: the centre-line observer below is the single source of truth.
    if (destroyed || opts.mode !== 'scrub') return;
    goal = target();
    report(names[nearestIndex(goal, names.length)] ?? first);
    if (rate <= 0) {
      shown = goal;
      opts.scrub(shown);
    } else if (!frame) {
      frame = requestFrame(step);
    }
  };
  const onRefresh = () => {
    dirty = true;
    onScroll();
  };

  const cleanups: Cleanup[] = [driver.listen(onScroll, onRefresh)];

  if (opts.mode === 'cut' && typeof IntersectionObserver !== 'undefined') {
    // A section is active while it crosses the viewport's centre line.
    const io = new IntersectionObserver(
      (entries) => {
        if (destroyed) return;
        const hit = entries.find((e) => e.isIntersecting);
        const section = hit && sections.find((s) => s.el === hit.target);
        if (section) report(section.name);
      },
      { rootMargin: '-50% 0px -50% 0px' },
    );
    sections.forEach(({ el }) => io.observe(el));
    cleanups.push(() => io.disconnect());
  }

  // Initial waypoint (restored scroll on back/forward): no scrub; the caller flies there.
  report(names[nearestIndex(shown, names.length)] ?? first, true);

  return {
    current: () => active ?? first,
    destroy() {
      if (destroyed) return;
      destroyed = true;
      cancelFrame(frame);
      frame = 0;
      cleanups.forEach((c) => c());
    },
  };
}
