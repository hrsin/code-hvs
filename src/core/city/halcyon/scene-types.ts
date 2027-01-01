import type { SceneContent, SectionId } from './sections';
import type { Spot } from '../place';
import type { MoodName } from './engine/moods';
import type { Lens, PlayInfo } from './play-types';
import type { Planned } from './city/skyline-ahead';
import type { Tier } from './engine/quality';
import type { Hover } from './engine/picker';
import type { EngineTimings } from './engine/timings';

export interface FrameInfo {
  T: number;
  section: number;
  /** 1 while the text of `section` should be read, 0 in flight. */
  reading: number;
  /** How far the camera leans after the pointer, from -1 to 1. */
  shift: number;
  /** Which role of Experience stands in the middle, or is nearest to it. */
  role?: number;
  /** Where on the page the thing stands that this stop's plate goes by (engine/spots.ts); null where there is none. */
  spot?: Spot | null;
}

export interface EngineCallbacks {
  /** `stage`: what is being done, a key of `gates.stages` in content.yaml. */
  progress?(share: number, stage: string): void;
  ready?(): void;
  frame?(f: FrameInfo): void;
  hover?(h: Hover | null): void;
  sectionChange?(id: SectionId, i: number): void;
  /** The front panel of the workshop was clicked. */
  openProject?(id: string): void;
  /** Another project came to the front. */
  projectChange?(id: string): void;
  /** The visitor took the car or a camera, or came back; also every frame in flight, with the speed, and while the rest of the city is loaded for it. */
  play?(i: PlayInfo): void;
  /** A category of skills was chosen in the scene, or -1 for all. */
  skillsChange?(i: number): void;
  /** A hidden sensor was found: how many so far, which one, and how many there are. */
  found?(count: number, which: number, all: number): void;
  error?(e: Error): void;
  /** Once, when the city shows: how long each stage of building it took. */
  timed?(t: EngineTimings): void;
  /** Once, some seconds later: frames a second over a short steady window. */
  paced?(fps: number): void;
}

/** Switches for tests and reviews; a visitor never sets them. */
export interface Trial {
  scale?: number | undefined;
  gi?: string | null;
  webgl?: boolean;
  noblur?: boolean;
  debug?: string | null;
  bundles?: boolean;
  frozen?: boolean;
  blunt?: boolean;
}

export interface EngineOptions {
  tier: Exclude<Tier, 'off'>;
  /** May the frame rate lower the resolution, and after that the tier? */
  auto: boolean;
  mood: MoodName;
  content: SceneContent;
  /** Where models/, paths/ and tex/ are served from. */
  base?: string;
  /** Play the way in through the clouds. */
  arrive?: boolean;
  /** The visitor asked for less motion. */
  still?: boolean;
  /** Section to open at. Asked at the last moment, because a visitor may have read on while the city was being built; the page should then make room for the scene. */
  start?: () => number;
  /** Hidden sensors found on earlier visits. */
  found?: readonly number[];
  /** Element whose height makes the page scroll, and a dark sheet for cuts. Made here when left out. */
  spacer?: HTMLElement;
  veil?: HTMLElement;
  /**
   * Built out of sight, behind a film of the city (ADR-137): the page's scroll is not this city's business, and between
   * two steps of the work it waits for this.
   */
  behind?: () => Promise<void>;
  /** The skyline, if it was worked out before (../film/ahead.ts). */
  skyline?: Planned | undefined;
  trial?: Trial;
}

export interface EngineHandle {
  scrollToSection(id: SectionId, instant?: boolean): void;
  /** To the next place where the page rests, or the one before: a role at Experience, a stop elsewhere. */
  step(by: 1 | -1): void;
  jumpTo(T: number): void;
  setMood(m: MoodName, instant?: boolean): void;
  /** The live site's older switch: 1 is day, 0 is night. */
  setDay(d: number, instant?: boolean): void;
  /** A page lies over the scene: hold the last frame, but let a change of mood finish. */
  setCovered(on: boolean): void;
  /** Stands the camera this many metres behind its place; 0 gives it back. */
  setBack(metres: number): void;
  /** Turns the workshop's arc by whole panels, or to one project. */
  projects: {
    step(by: number): void;
    show(id: string): void;
  };
  /** The floating skills: a category by number or name, or null for all of them. The page's own buttons call this. */
  skills: {
    show(which: number | string | null): void;
    readonly chosen: number;
  };
  /** Free flight and photographs. `leave` gives the page back exactly as it was. */
  fly(): void;
  photo(): void;
  leave(): void;
  /** In flight: the next view of the car, and whether pushing the nose up means down. */
  pilot: { view(): void; flip(on: boolean): void };
  /** The lowest resolution and the lightest life in the streets this city can go down to, at once. */
  easiest(): void;
  /** The camera of photo mode. */
  lens: { set(s: Partial<Lens>): void; save(): Promise<Blob> };
  stats(): { fps: number; calls: number; triangles: number; tier: Tier; share: number };
  dispose(): void;
}
