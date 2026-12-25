/**
 * The scene behind the interface of the live site's present engine (its src/core/city/engine/Engine.ts and timeline.ts), so that its React page can mount this city with few changes. The parts the page needs before the city is there are in timeline.ts, which must stay free of three.js.
 * What is the same, what differs and what has no counterpart is written down in docs/PORTING.md. tools/port.mjs mounts the scene through this file and checks it.
 */
import { createEngine as create } from '../scene';
import type { EngineHandle as Handle } from '../scene-types';
import type { MoodName } from '../engine/moods';
import type { Tier } from '../engine/quality';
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
}
export interface HoverInfo {
  id: string;
  label: string;
  section: SectionId;
  x: number;
  y: number;
}
export interface EngineCallbacks {
  progress?(p: number, label: string): void;
  ready?(): void;
  frame?(f: FrameInfo): void;
  hover?(h: HoverInfo | null): void;
  error?(e: Error): void;
  /** New: the front panel of the workshop was clicked. */
  openProject?(slug: string): void;
  /** New: a category of skills was chosen in the scene, or -1 for all. */
  skillsChange?(i: number): void;
}
export interface EngineOptions {
  tier: Exclude<Tier, 'off'>;
  auto: boolean;
  day?: () => boolean;
  /** New: the words the city shows. */
  content: SceneContent;
  /** New: start in this mood whatever `day` says. */
  mood?: MoodName;
  /** New: the element that gives the page its length. */
  spacer?: HTMLElement;
  /** New: where models/, paths/ and tex/ are served from. */
  base?: string;
  /** New: play the way in through the clouds. */
  arrive?: boolean;
}
export interface EngineHandle extends Pick<
  Handle,
  | 'jumpTo'
  | 'stats'
  | 'setCovered'
  | 'setMood'
  | 'setDay'
  | 'skills'
  | 'fly'
  | 'photo'
  | 'leave'
  | 'lens'
  | 'dispose'
> {
  scrollToSection(id: SectionId): void;
  /** The arc of projects: turn it, ask which one is in front, and hear when that changes. */
  projects: Handle['projects'] & {
    front(): string;
    listen(fn: (slug: string) => void): () => void;
  };
}

export async function createEngine(
  canvas: HTMLCanvasElement,
  o: EngineOptions,
  cb: EngineCallbacks = {},
  signal?: AbortSignal,
): Promise<EngineHandle> {
  const opacities = SECTION_IDS.map(() => 0);
  const mood = o.mood ?? (o.day && !o.day() ? 'night' : 'day');
  // the page can be read, and scrolled, while the city is being built: begin where the visitor has got to
  const reached = (): number =>
    readSections(
      (scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight)) * TOTAL,
      [],
    );
  let front = o.content.projects[0]?.id ?? '';
  const listeners = new Set<(slug: string) => void>();
  const city = await create(
    canvas,
    {
      tier: o.tier,
      auto: o.auto,
      mood,
      content: o.content,
      start: reached,
      still: matchMedia('(prefers-reduced-motion: reduce)').matches,
      ...(o.arrive ? { arrive: true } : {}),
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
      skillsChange: (i) => cb.skillsChange?.(i),
      // a card fades with its own flight here, so its visibility comes from the engine and not from the scroll alone
      frame: (f) => {
        opacities.fill(0);
        opacities[f.section] = f.reading;
        cb.frame?.({ T: f.T, opacities, active: f.section, shift: 0 });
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
    jumpTo: (T) => city.jumpTo(T),
    stats: () => city.stats(),
    setCovered: (v) => city.setCovered(v),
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
    skills: city.skills,
    fly: () => city.fly(),
    photo: () => city.photo(),
    leave: () => city.leave(),
    lens: city.lens,
    dispose: () => {
      listeners.clear();
      city.dispose();
    },
  };
}
