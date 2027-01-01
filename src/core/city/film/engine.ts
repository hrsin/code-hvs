/**
 * The city as a film: the same interface as the 3D engine (halcyon/port/live.ts), played instead of drawn (ADR-123).
 * The scroll and its flights are the engine's own (camera/scroll.ts); only the picture comes from elsewhere: a loop for
 * each place where the page rests and a clip for each way between two of them (ADR-146). No three.js here: that is the point.
 */
import { Scroller } from '../halcyon/camera/scroll';
import { isRoll, roleAt } from '../halcyon/camera/holds';
import { locate } from '../halcyon/camera/locate';
import type { EngineCallbacks, EngineHandle, EngineOptions } from '../halcyon/port/live';
import { readSections, SECTION_IDS, TOTAL } from '../halcyon/port/timeline';
import { type Clip, CLIPS, cueAt, TRAVEL } from './clips';
import { readLink, readView } from './device';
import { Reel } from './reel';
import { cutFor, type Playable } from './size';
import { spotIn, wordsAt } from './timing';

/** What the 3D city behind a film (joined.ts) needs to know of it. */
export interface FilmHandle extends EngineHandle {
  /** The stop the page is in, or nearest to; and whether it stands there. */
  readonly section: number;
  readonly resting: boolean;
  /** The place on the scroll where that stop rests: at Experience, the role in the middle. */
  readonly rest: number;
  /** It is still getting its clips: nothing else should take the line. */
  readonly fetching: boolean;
  /** The 3D city shows in its place: page and film stand still. */
  hold(on: boolean): void;
  /** Shows the film again, as soon as it has the picture of this place. */
  bringBack(): void;
}
/** Seconds a flight may wait for its pictures, all in all, before it lands without them. */
const PATIENCE = 4;

export interface FilmOptions extends EngineOptions {
  /** The sizes there are, and how well this browser plays them (device.ts). */
  sizes?: readonly Playable[];
  /** The computer is busy with something else, such as building the 3D city: see ReelOptions. */
  strained?: () => boolean;
}

/** What comes after a clip if the visitor goes on, or is on the way already. */
function nextOf(clip: Clip): Clip | null {
  const [kind, n] = clip.split('-');
  const k = Number(n);
  const next: Clip = kind === 'stand' ? `way-${k}` : `stand-${kind === 'way' ? k + 1 : k}`;
  return CLIPS.includes(next) ? next : null;
}

/** The page is ready at once: until the first picture of the film is there (`progress` 1) the still pictures show. */
export async function createEngine(
  canvas: HTMLCanvasElement,
  o: FilmOptions,
  cb: EngineCallbacks = {},
  signal?: AbortSignal,
): Promise<FilmHandle> {
  signal?.throwIfAborted();
  const mood = (typeof o.mood === 'function' ? o.mood() : o.mood) ?? 'night';
  let cut = cutFor(innerWidth, innerHeight);
  const reel = new Reel(canvas, {
    ...{ mood, cut, can: o.sizes ?? [], link: readLink(), view: readView },
    ...(o.strained ? { strained: o.strained } : {}),
    first: () => cb.progress?.(1, 'ready'),
  });
  const resize = (): void => {
    const now = cutFor(innerWidth, innerHeight);
    if (o.sizes?.some((s) => s.rung.cut === now)) cut = now;
    reel.fit(cut);
  };
  addEventListener('resize', resize);

  const spacer = o.spacer ?? document.body.appendChild(document.createElement('div'));
  // the page can be read before the film is there: begin where the visitor has got to
  const way = Math.max(1, document.documentElement.scrollHeight - innerHeight);
  const from = readSections((scrollY / way) * TOTAL, []);
  const scroll = new Scroller(
    spacer,
    document.createElement('div'), // nothing goes dark here
    TRAVEL,
    (i) => cb.sectionChange?.(SECTION_IDS[i]!, i),
    () => {},
  );
  scroll.flies = (a, b) => reel.can(b > a ? `way-${a}` : `back-${b}`) && (b > a || isRoll(b));
  scroll.fly(from, true);

  let covered = false;
  let held = false;
  let due = false;
  let fps = 60;
  let last = performance.now();
  let asked = 0;
  const opacities = SECTION_IDS.map(() => 0);
  const cue = (): ReturnType<typeof cueAt> =>
    scroll.flying ? cueAt(scroll.T, scroll.course.dir < 0) : cueAt(scroll.rest);
  /** Seconds this flight has waited for its pictures. The words do not wait with it. */
  let waited = 0;
  const frame = (now: number): void => {
    asked = requestAnimationFrame(frame);
    const ms = now - last;
    last = now;
    fps += (1000 / Math.max(1, ms) - fps) * 0.05;
    if (covered || held) return;
    const dt = Math.min(0.5, ms / 1000); // the clips go by the clock, however busy the page is
    const now0 = cue();
    const waits = scroll.flying && reel.waits(now0, nextOf(now0.clip));
    waited = scroll.flying ? waited + (waits ? dt : 0) : 0;
    if (waited > PATIENCE) {
      waited = 0;
      reel.tooSlow();
      scroll.cutShort();
    }
    scroll.update(waits ? 0 : dt);
    const shows = cue();
    reel.follow(shows, nextOf(shows.clip));
    if (due && reel.at(shows.clip)) {
      due = false;
      reel.show();
    }
    const { T } = scroll;
    const p = locate(T, TRAVEL);
    const words = p.moving && scroll.flying ? wordsAt(p.u, TRAVEL[p.index]!, waited) : null;
    const active = words ? p.index + (words.next ? 1 : 0) : scroll.section;
    const reading = words ? words.reading : 1;
    opacities.fill(0);
    opacities[active] = reading;
    const spot = reading > 0 ? spotIn(active, innerWidth, canvas.clientHeight, cut) : null;
    cb.frame?.({ T, opacities, active, shift: 0, spot, role: Math.round(roleAt(T)) });
  };
  asked = requestAnimationFrame(frame);
  reel.show();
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
    get section() {
      return scroll.section;
    },
    get resting() {
      return scroll.resting;
    },
    get rest() {
      return scroll.rest;
    },
    get fetching() {
      return reel.fetching;
    },
    hold: (on) => {
      held = scroll.paused = on;
      if (!on) return;
      due = false;
      reel.pause();
      reel.hide();
    },
    bringBack: () => void (due = true),
    scrollToSection: (id) => scroll.fly(SECTION_IDS.indexOf(id)),
    step: (by) => scroll.step(by),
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
    pilot: { view: nothing, flip: nothing },
    lens: { set: nothing, save: () => Promise.reject(new Error('A film cannot be photographed')) },
    dispose: () => {
      cancelAnimationFrame(asked);
      removeEventListener('resize', resize);
      scroll.dispose();
      reel.dispose();
      if (!o.spacer) spacer.remove();
    },
  };
}

/** A film without the 3D city behind it: nobody can fly here. */
export const createPlain: typeof createEngine = async (...all) =>
  Object.assign(await createEngine(...all), { grounded: true as const });
