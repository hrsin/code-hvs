/**
 * The scene behind the interface of the live site's present engine (its src/core/city/engine/Engine.ts and timeline.ts), so that its React page can mount this city with few changes. The parts the page needs before the city is there are in timeline.ts, which must stay free of three.js.
 * What is the same, what differs and what has no counterpart is written down in docs/PORTING.md. tools/port.mjs mounts the scene through this file and checks it.
 */
import { createEngine as create } from '../scene';
import type { EngineHandle as Handle } from '../scene-types';
import type { Spot } from '../../place';
import type { MoodName } from '../engine/moods';
import type { Tier } from '../engine/quality';
import type { PlayInfo } from '../play-types';
import type { Planned } from '../city/skyline-ahead';
import type { EngineTimings } from '../engine/timings';
import type { SceneContent, SectionId as Own } from '../sections';
import { readSections, SECTION_IDS, TOTAL, type SectionId } from './timeline';

const own = (id: SectionId): Own => (id === 'about' ? 'experience' : id);
const theirs = (id: Own): SectionId => (id === 'experience' ? 'about' : id);
const LABEL: Record<SectionId, string> = {
  hero: 'Arrival',
  about: 'Experience',
  projects: 'Projects',
  skills: 'Skills',
  contact: 'Contact',
};

export interface FrameInfo {
  T: number;
  opacities: number[];
  active: number;
  shift: number;
  /** New: which role of Experience stands in the middle, or is nearest to it; 0 is the newest. */
  role?: number;
  /** New: where on the page the thing stands that this section's plate goes by, if the scene knows one. */
  spot?: Spot | null;
}
export interface HoverInfo {
  id: string;
  label: string;
  section: SectionId;
  x: number;
  y: number;
}
export interface EngineCallbacks {
  progress?(p: number, stage: string): void;
  ready?(): void;
  frame?(f: FrameInfo): void;
  hover?(h: HoverInfo | null): void;
  error?(e: Error): void;
  /** New: the front panel of the workshop was clicked. */
  openProject?(slug: string): void;
  /** New: a category of skills was chosen in the scene, or -1 for all. */
  skillsChange?(i: number): void;
  /** New: the page rests at another section. `i` is its place. */
  sectionChange?(id: SectionId, i: number): void;
  /** New: the visitor took the car or a camera, or came back; also every frame in flight. */
  play?(i: PlayInfo): void;
  /** New: a hidden sensor was found: how many so far, which one, and how many there are. */
  found?(count: number, which: number, all: number): void;
  /** New: once, when the city shows: how long each stage of building it took. */
  timed?(t: EngineTimings): void;
  /** New: once, some seconds later: frames a second over a short steady window. */
  paced?(fps: number): void;
}
export interface EngineOptions {
  tier: Exclude<Tier, 'off'>;
  auto: boolean;
  day?: () => boolean;
  /** New: the words the city shows. */
  content: SceneContent;
  /** New: start in this mood whatever `day` says. As a function it is asked when the city begins to build. */
  mood?: MoodName | (() => MoodName);
  /** New: the element that gives the page its length. */
  spacer?: HTMLElement;
  /** New: where models/, paths/ and tex/ are served from. */
  base?: string;
  /** New: built behind a film (../../film/joined.ts), which moves the page; between two steps of the work it waits for this. */
  behind?: () => Promise<void>;
  /** New: the skyline, if it was worked out before (../../film/ahead.ts). */
  skyline?: Planned;
  /** New: play the way in through the clouds. */
  arrive?: boolean;
  /** New: hidden sensors found on earlier visits. */
  found?: readonly number[];
}
export interface EngineHandle extends Pick<
  Handle,
  | 'jumpTo'
  | 'step'
  | 'stats'
  | 'setCovered'
  | 'setBack'
  | 'setMood'
  | 'setDay'
  | 'fly'
  | 'photo'
  | 'leave'
  | 'pilot'
  | 'lens'
  | 'dispose'
> {
  /** True where the city is a film (../../film): nothing in it can be touched or changed. */
  readonly film?: true;
  /** True where there are no graphics to fly with (no WebGL 2, or drawn by the processor): it is not offered. */
  readonly grounded?: boolean;
  /** "Fly anyway": the answer to `PlayInfo.ask`. `leave` is the other one. */
  anyway?(): void;
  /** The lowest resolution and the lightest streets there are, at once. */
  easiest?(): void;
  scrollToSection(id: SectionId): void;
  /** The arc of projects: turn it, ask which one is in front, and hear when that changes. */
  projects: Handle['projects'] & {
    front(): string;
    listen(fn: (slug: string) => void): () => void;
  };
  /** The categories of skills: choose one, ask which one it is, and hear when that changes. */
  skills: Handle['skills'] & { listen(fn: () => void): () => void };
}

export async function createEngine(
  canvas: HTMLCanvasElement,
  o: EngineOptions,
  cb: EngineCallbacks = {},
  signal?: AbortSignal,
): Promise<EngineHandle> {
  const opacities = SECTION_IDS.map(() => 0);
  const asked = typeof o.mood === 'function' ? o.mood() : o.mood;
  const mood = asked ?? (o.day && !o.day() ? 'night' : 'day');
  // the page can be read, and scrolled, while the city is being built: begin where the visitor has got to
  const reached = (): number =>
    readSections(
      (scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight)) * TOTAL,
      [],
    );
  let front = o.content.projects[0]?.id ?? '';
  const listeners = new Set<(slug: string) => void>();
  const choosers = new Set<() => void>();
  const city = await create(
    canvas,
    {
      tier: o.tier,
      auto: o.auto,
      mood,
      content: o.content,
      start: reached,
      still: matchMedia('(prefers-reduced-motion: reduce)').matches,
      ...(o.behind ? { behind: o.behind } : {}),
      ...(o.skyline ? { skyline: o.skyline } : {}),
      ...(o.arrive ? { arrive: true } : {}),
      ...(o.found ? { found: o.found } : {}),
      ...(o.spacer ? { spacer: o.spacer } : {}),
      ...(o.base ? { base: o.base } : {}),
    },
    {
      progress: (p, l) => cb.progress?.(p, l),
      ready: () => cb.ready?.(),
      error: (e) => cb.error?.(e),
      openProject: (id) => cb.openProject?.(id),
      projectChange: (id) => {
        front = id;
        listeners.forEach((l) => l(id));
      },
      skillsChange: (i) => {
        cb.skillsChange?.(i);
        choosers.forEach((l) => l());
      },
      sectionChange: (id, i) => cb.sectionChange?.(theirs(id), i),
      play: (i) => cb.play?.(i),
      found: (n, i, all) => cb.found?.(n, i, all),
      timed: (t) => cb.timed?.(t),
      paced: (n) => cb.paced?.(n),
      // a card fades with its own flight here, so its visibility comes from the engine and not from the scroll alone
      frame: (f) => {
        opacities.fill(0);
        opacities[f.section] = f.reading;
        cb.frame?.({
          ...{ T: f.T, opacities, active: f.section, shift: f.shift, spot: f.spot ?? null },
          role: f.role ?? 0,
        });
      },
      hover: (h) =>
        cb.hover?.(
          h && { id: h.id, label: LABEL[theirs(h.id)], section: theirs(h.id), x: h.x, y: h.y },
        ),
    },
    signal,
  );
  return {
    scrollToSection: (id) => city.scrollToSection(own(id)),
    step: (by) => city.step(by),
    jumpTo: (T) => city.jumpTo(T),
    stats: () => city.stats(),
    setCovered: (v) => city.setCovered(v),
    setBack: (m) => city.setBack(m),
    setMood: (m, i) => city.setMood(m, i),
    setDay: (d, i) => city.setDay(d, i),
    projects: {
      ...city.projects,
      front: () => front,
      listen: (fn) => {
        listeners.add(fn);
        return () => void listeners.delete(fn);
      },
    },
    skills: {
      show: (w) => city.skills.show(w),
      get chosen() {
        return city.skills.chosen;
      },
      listen: (fn) => {
        choosers.add(fn);
        return () => void choosers.delete(fn);
      },
    },
    fly: () => city.fly(),
    photo: () => city.photo(),
    pilot: city.pilot,
    leave: () => city.leave(),
    easiest: () => city.easiest(),
    lens: city.lens,
    dispose: () => {
      listeners.clear();
      choosers.clear();
      city.dispose();
    },
  };
}
