/**
 * The city as a film: the same interface as the 3D engine (halcyon/port/live.ts), played instead of drawn (ADR-123).
 * The scroll, its flights and its cuts are the engine's own (camera/scroll.ts); only the picture comes from elsewhere.
 * No three.js here: that is the point.
 */
import { Scroller } from '../halcyon/camera/scroll';
import { locate } from '../halcyon/camera/locate';
import type { EngineCallbacks, EngineHandle, EngineOptions } from '../halcyon/port/live';
import { readSections, SECTION_IDS, TOTAL } from '../halcyon/port/timeline';
import { Reel } from './reel';
import { filmAt, paceAt, spotIn, TRAVEL } from './timing';

const VEIL =
  'position:fixed;inset:0;background:#07090f;opacity:0;pointer-events:none;transition:opacity .3s ease';

export async function createEngine(
  canvas: HTMLCanvasElement,
  o: EngineOptions,
  cb: EngineCallbacks = {},
  signal?: AbortSignal,
): Promise<EngineHandle> {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const mood = (typeof o.mood === 'function' ? o.mood() : o.mood) ?? 'night';
  const shape = o.tier === 'phone' ? 'tall' : 'wide';
  const reel = new Reel(canvas, mood, shape);
  cb.progress?.(0.3, 'Loading the film');
  try {
    await reel.ready();
    signal?.throwIfAborted();
  } catch (e) {
    reel.dispose();
    throw e;
  }
  const veil = document.createElement('div');
  veil.style.cssText = VEIL;
  document.body.append(veil);

  const spacer = o.spacer ?? document.body.appendChild(document.createElement('div'));
  // the page can be read before the film is there: begin where the visitor has got to
  const way = Math.max(1, document.documentElement.scrollHeight - innerHeight);
  const from = readSections((scrollY / way) * TOTAL, []);
  /** After a cut nothing moves on until the film has found its place, or the dark would lift on the old view. */
  let cut = false;
  const scroll = new Scroller(
    spacer,
    veil,
    TRAVEL,
    (i) => cb.sectionChange?.(SECTION_IDS[i]!, i),
    () => void (cut = true),
  );
  scroll.still = still;
  scroll.fly(from, true);

  let covered = false;
  let fps = 60;
  let last = performance.now();
  let was = scroll.T;
  let asked = 0;
  const opacities = SECTION_IDS.map(() => 0);
  const frame = (now: number): void => {
    asked = requestAnimationFrame(frame);
    const ms = now - last;
    last = now;
    fps += (1000 / Math.max(1, ms) - fps) * 0.05;
    if (covered) return;
    // while the film waits for its next pictures the flight waits too, or it would arrive without it
    if (cut && reel.at(filmAt(scroll.T))) cut = false;
    scroll.update(cut || reel.waiting ? 0 : Math.min(0.1, ms / 1000));
    const { T } = scroll;
    const part = filmAt(T);
    reel.follow(still ? [part[0], part[0]] : part, T > was, paceAt(T));
    was = T;
    const p = locate(T, TRAVEL);
    opacities.fill(0);
    opacities[p.section] = p.reading;
    const spot = p.reading > 0 ? spotIn(p.section, innerWidth, canvas.clientHeight, shape) : null;
    cb.frame?.({ T, opacities, active: p.section, shift: 0, spot });
  };
  asked = requestAnimationFrame(frame);
  reel.show();
  cb.progress?.(1, 'Ready');
  cb.ready?.();

  const ids = o.content.projects.map((p) => p.id);
  let front = 0;
  let chosen = -1;
  const fronts = new Set<(slug: string) => void>();
  const choices = new Set<() => void>();
  const bring = (i: number): void => {
    if (i < 0 || i === front) return;
    front = i;
    fronts.forEach((l) => l(ids[i]!));
  };
  const nothing = (): void => {};
  return {
    film: true,
    scrollToSection: (id) => scroll.fly(SECTION_IDS.indexOf(id)),
    jumpTo: (T) => scroll.jump(T),
    setMood: (m, instant) => reel.setMood(m, instant),
    setDay: (d, instant) => reel.setMood(d >= 0.5 ? 'day' : 'night', instant),
    setCovered: (v) => {
      covered = scroll.covered = v;
      if (v) reel.pause();
    },
    stats: () => ({ fps: Math.round(fps), calls: 0, triangles: 0, tier: o.tier, share: 1 }),
    // the panels in the picture stay as they were recorded; the page's own words follow
    projects: {
      step: (by) => bring((((front + by) % ids.length) + ids.length) % ids.length),
      show: (id) => bring(ids.indexOf(id)),
      front: () => ids[front] ?? '',
      listen: (l) => {
        fronts.add(l);
        return () => void fronts.delete(l);
      },
    },
    skills: {
      show: (w) => {
        chosen = typeof w === 'number' ? w : -1;
        choices.forEach((l) => l());
      },
      get chosen() {
        return chosen;
      },
      listen: (l) => {
        choices.add(l);
        return () => void choices.delete(l);
      },
    },
    setBack: nothing,
    fly: nothing,
    photo: nothing,
    leave: nothing,
    lens: { set: nothing, save: () => Promise.reject(new Error('A film cannot be photographed')) },
    dispose: () => {
      cancelAnimationFrame(asked);
      scroll.dispose();
      reel.dispose();
      veil.remove();
      if (!o.spacer) spacer.remove();
    },
  };
}
