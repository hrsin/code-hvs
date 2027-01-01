import { U } from './engine/air';
import type { EngineCallbacks, EngineHandle, EngineOptions } from './scene-types';
import { learned, type Tier, TIERS } from './engine/quality';
import { files } from './engine/files';
import { Timeline } from './camera/timeline';
import { loadPath } from './camera/path';
import { makePose } from './camera/path-types';
import { createWorld } from './world-create';
import { Lead } from './camera/lead';
import { Rig } from './camera/rig';
import { wayOf } from './camera/way';
import { SECTIONS } from './sections';
import { roleAt, settled } from './camera/holds';
import { Scroller } from './camera/scroll';
import { Hands } from './hands';
import { Play } from './play';
import { Pace } from './engine/pace';
import { compileFrames, newTick } from './engine/compile';
import { Governor } from './engine/governor';
import { Steady, timingsOf } from './engine/timings';
import { spotOf } from './engine/spots';

/** How much faster the arrival plays once the visitor wants to get on. */
const HURRY = 2.7;

/** The cloud parts round the camera as it falls through, and the opening runs out to the horizon. It is never simply switched off. */
export function deckAt(t: number, end: number): void {
  U.deck.value = t < end ? 1 - Math.min(1, Math.max(0, (t - end + 0.9) / 0.9)) : 0;
  U.part.value = t < PART ? 0 : 46 * Math.exp((t - PART) * 1.6);
}

const PART = 2.75;

const breathe = (): Promise<void> => new Promise((f) => setTimeout(f));

/** Builds the city on a canvas and lets the page's scroll fly through it. Knows nothing about the page around it. */
export async function createEngine(
  canvas: HTMLCanvasElement,
  o: EngineOptions,
  cb: EngineCallbacks = {},
  signal?: AbortSignal,
): Promise<EngineHandle> {
  return (await build(canvas, o, cb, signal)).handle;
}

/** The same, with its insides, for the review bench. */
export async function build(
  canvas: HTMLCanvasElement,
  o: EngineOptions,
  cb: EngineCallbacks,
  signal?: AbortSignal,
) {
  const x = o.trial ?? {};
  const q = TIERS[o.tier];
  const breath = o.behind ?? breathe;
  const still = o.still ?? false;
  const own: HTMLElement[] = [];
  const sheet = (id: string, css: string): HTMLElement => {
    const e = document.createElement('div');
    e.id = id;
    e.style.cssText = css;
    document.body.append(e);
    own.push(e);
    return e;
  };
  if (o.base) files.base = o.base;
  const began = Math.round(performance.now());
  cb.progress?.(0.02, 'plans');
  // the paths come first: the city is planned around them
  const [line, arrival] = await Promise.all([Timeline.load(), loadPath('arrival')]);
  signal?.throwIfAborted();
  const paths = Math.round(performance.now());
  const world = await createWorld(canvas, o.content, [arrival, ...line.flights], {
    mood: o.mood,
    scale: x.scale ?? q.scale,
    gi: x.gi ?? null,
    webgl: x.webgl ?? false,
    blur: q.blur && !x.noblur && !still,
    debug: x.debug ?? null,
    bundles: x.bundles ?? true,
    quality: q,
    pause: breath,
    skyline: o.skyline,
    progress: (p, l) => cb.progress?.(0.02 + p * 0.5, l),
  });
  if (signal?.aborted) {
    world.dispose();
    signal.throwIfAborted();
  }
  Object.assign(world.marks, { began, paths });
  world.still = still;
  world.marksOf.deck.panels.calm = still;
  world.marksOf.ledger.board.calm.value = still ? 1 : 0;
  const { cam, cars } = world;
  const lead = new Lead(cars[0]!.group, line);
  const rig = new Rig();
  const pose = Object.assign(makePose(), {
    section: 0,
    id: SECTIONS[0]!,
    flight: 0,
    reading: 1,
    within: 0,
  });
  rig.calm = still;
  for (const c of cars.slice(1)) c.group.visible = false;
  const spacer = o.spacer ?? sheet('scroll', '');
  const veil =
    o.veil ??
    sheet(
      'veil',
      'position:fixed;inset:0;background:#07090f;opacity:0;pointer-events:none;transition:opacity .3s ease',
    );

  let tier: Tier = o.tier;
  let frozen = x.frozen ?? false;
  let covered = false;
  let intro = o.arrive ? 0 : -1;
  let pace = 1;
  let haste = 1;
  /** What was asked for during the arrival. */
  let then: (() => void) | null = null;
  let fps = 60;
  let sharp = !!x.blunt;
  let since = 0;
  let scroll: Scroller | null = null;
  let front = 0;
  let off = false;
  world.finds.recall(o.found ?? []);
  world.finds.onFind = (n, i, all) => cb.found?.(n, i, all);
  /** Lets the bench take the camera; null follows the scroll. */
  const bench: { place: ((time: number, dt: number) => void) | null; at: number | null } = {
    place: null,
    at: null,
  };
  const route = (time: number, dt: number): void => {
    if (intro >= 0) {
      pace += (haste - pace) * (1 - Math.exp(-dt * 3.5));
      intro += dt * pace;
      deckAt(intro, arrival.duration);
      arrival.at(intro, pose);
      Object.assign(pose, { section: 0, flight: 0.5 });
      lead.update(0, time, dt);
      rig.apply(cam, pose, time, dt);
      if (world.ahead) {
        const at = Math.min(0, intro - arrival.duration);
        world.ahead.course = { at, dir: 1, cut: -1, resting: false };
      }
      world.word = 0;
      cb.frame?.({ T: 0, section: 0, reading: 1, shift: rig.lean });
      if (intro >= arrival.duration) {
        intro = -1;
        U.deck.value = 0;
        scroll?.release();
        then?.();
        then = null;
      }
      return;
    }
    if (bench.at === null) scroll?.update(dt);
    const T = bench.at ?? scroll?.T ?? 0;
    line.at(T, pose);
    lead.update(T, time, dt);
    rig.apply(cam, pose, bench.at === null ? time : 0, dt);
    // the camera has just moved, and is told where it stands only when the frame is drawn
    cam.updateMatrixWorld();
    if (world.ahead && scroll) {
      const { course, resting } = scroll;
      world.ahead.course = { at: line.along(T), ...course, resting };
    }
    const spot = pose.reading > 0 ? spotOf(pose.section, cam, innerWidth, innerHeight) : null;
    const { section, reading } = pose;
    cb.frame?.({ T, section, reading, shift: rig.lean, spot, role: Math.round(roleAt(T)) });
    world.word = 0;
  };
  const frame = (dt: number): void => {
    const deck = world.marksOf.deck;
    // not in flight: the page is given back as it was left, with the same project in front
    const there = !!scroll?.resting && !play?.active;
    deck.watched = (there || bench.at !== null) && pose.section === 2;
    hands?.update(world.time, dt);
    play?.waits(covered);
    if (world.ahead) world.ahead.loose = !!(play?.active || bench.place);
    const place = bench.place ?? (play?.active ? play.place.bind(play) : route);
    world.frame(dt, (time, d) => {
      place(time, d);
      // the thread of roles turns with the page alone, so that the film of this, and its recorder, turn it alike
      const T = bench.at ?? scroll?.T ?? 0;
      world.marksOf.ledger.board.turn(roleAt(still ? settled(T) : T));
    });
    if (play?.active) world.word = 0;
    world.finds.update(
      cam,
      world.time,
      play?.car?.pos ?? null,
      !!play?.car || (!!scroll?.resting && pose.section !== 2 && intro < 0),
    );
    if (deck.panels.front !== front) {
      front = deck.panels.front;
      cb.projectChange?.(o.content.projects[front]!.id);
    }
  };
  let hands: Hands | null = null;
  let play: Play | null = null;

  // every shader the visit will need is built now, side by side, behind the still picture
  world.marks.lit = Math.round(performance.now());
  world.warm(true);
  const turn = new Pace(breath);
  const t0 = performance.now();
  const n = await compileFrames(
    world.r,
    world.scene,
    world.parts(() => frame(0)),
    () => turn.rest(),
    (s) => cb.progress?.(0.52 + s * 0.44, 'lamps'),
  );
  world.marks[`compiled ${n}`] = Math.round(performance.now() - t0);
  if (signal?.aborted) {
    world.dispose();
    own.forEach((e) => e.remove());
    signal.throwIfAborted();
  }
  // WebGL 2 finishes a shader only when it draws with it, so there the city is drawn share by share as well, waiting for the card after each
  if (!world.modern) {
    for (const s of world.parts(() => frame(0), 14)) {
      newTick(world.r);
      s.draw();
      await world.settled();
    }
  } else {
    newTick(world.r);
    frame(0);
    await breathe();
  }
  world.warm(false);
  world.resize();
  world.marks.shaders = Math.round(performance.now());
  /** Ends the arrival at once: only while the page is dark, or for tests. */
  const land = (): void => {
    intro = -1;
    U.deck.value = 0;
    if (scroll) scroll.held = false;
  };
  const from = o.start?.() ?? 0;
  scroll = new Scroller(
    spacer,
    veil,
    line.seconds,
    (i) => cb.sectionChange?.(SECTIONS[i]!, i),
    (i) => {
      land();
      rig.cut(i);
    },
    !o.behind,
  );
  scroll.still = still;
  scroll.hurry = () => {
    haste = HURRY;
  };
  scroll.fly(from, true);
  intro = o.arrive && !from ? 0 : -1;
  scroll.held = intro >= 0;
  world.lookAhead(wayOf(intro >= 0 ? arrival : null, line, still));
  play = new Play(world, canvas, scroll, line, (i) => cb.play?.(i), still);
  hands = new Hands(canvas, world, rig, {
    here: () =>
      play!.active || bench.place || bench.at !== null || !scroll?.resting || intro >= 0
        ? null
        : SECTIONS[pose.section]!,
    go: (id) => scroll!.fly(SECTIONS.indexOf(id)),
    open: (id) => cb.openProject?.(id),
    skill: (i) => {
      const t = world.marksOf.tree.skills;
      t.show(t.chosen === i ? -1 : i);
      cb.skillsChange?.(t.chosen);
    },
    hover: (h) => cb.hover?.(h),
  });
  frame(0);
  world.marks['first frame'] = Math.round(performance.now());
  await world.settled();
  world.marks['on screen'] = Math.round(performance.now());

  const stop = new AbortController();
  const on = { signal: stop.signal, passive: true };
  const hurry = (): void => {
    if (intro >= 0) haste = HURRY;
  };
  for (const e of ['wheel', 'keydown', 'pointerdown', 'touchstart'] as const) {
    addEventListener(e, hurry, on);
  }
  addEventListener('resize', () => world.resize(), on);
  const lighter = (): boolean => {
    if (tier === 'high') tier = 'medium';
    else if (tier === 'medium') tier = 'low';
    else return false;
    const p = TIERS[tier as 'medium' | 'low'];
    world.post.lighten();
    world.thin(p.traffic, p.people, p.rain);
    learned(tier);
    return true;
  };
  const governor = new Governor({
    scale: (s) => world.setShare(s),
    lighter: () => o.tier !== 'phone' && lighter(),
  });
  const steady = new Steady((n) => cb.paced?.(n));
  let last = performance.now();
  void world.r.setAnimationLoop(() => {
    const now = performance.now();
    const ms = now - last;
    last = now;
    fps += (1000 / Math.max(1, ms) - fps) * 0.05;
    const drawn = !(frozen || off || (covered && !world.mood.moving));
    steady.tick(now, drawn);
    if (!drawn) return;
    frame(Math.min(0.1, ms / 1000));
    since += ms;
    if (o.auto && since > 3000 && !document.hidden) governor.frame(ms);
    // once the visitor stands still at a stop, the sharp surfaces may come in
    if (!sharp && since > 1500 && scroll?.resting && intro < 0) {
      sharp = true;
      void world.sharpen();
    }
  });
  (world.r as unknown as { onDeviceLost: (i: { message?: string }) => void }).onDeviceLost = (
    i,
  ) => {
    if (!off) {
      off = true;
      cb.error?.(new Error(`The graphics device was lost: ${i.message ?? 'no reason given'}`));
    }
  };
  cb.progress?.(1, 'ready');
  cb.ready?.();
  const timings = timingsOf(world.marks);
  if (timings) cb.timed?.(timings);

  const panels = world.marksOf.deck.panels;
  const tree = world.marksOf.tree.skills;
  const groups = o.content.skills;
  const handle: EngineHandle = {
    scrollToSection: (id, instant) => {
      if (instant) land();
      // asked for from the air: the way there is the way back to the page
      if (play!.active) play!.leave(SECTIONS.indexOf(id));
      else scroll!.fly(SECTIONS.indexOf(id), instant);
    },
    step: (by) => scroll!.step(by),
    jumpTo: (T) => {
      land();
      scroll!.jump(T);
    },
    setMood: (m, instant) => world.setMood(m, instant),
    setDay: (d, instant) => world.setMood(d >= 0.5 ? 'day' : 'night', instant),
    setBack: (m) => {
      rig.back = m;
    },
    setCovered: (v) => {
      covered = v;
      scroll!.covered = v;
      play!.waits(v); // no more frames are drawn, so nobody else would look
    },
    fly: () => {
      if (intro >= 0) {
        hurry();
        then = () => void play!.fly(0);
      } else if (scroll!.resting) void play!.fly(pose.section);
    },
    pilot: { view: () => play!.view(), flip: (on) => play!.flip(on) },
    photo: () => {
      if (intro >= 0) {
        hurry();
        then = () => void play!.photo();
      } else void play!.photo();
    },
    leave: () => play!.leave(),
    easiest: () => governor.lowest(),
    lens: { set: (s) => play!.adjust(s), save: () => world.picture() },
    skills: {
      show: (w) => {
        const i =
          w === null
            ? -1
            : typeof w === 'number'
              ? w
              : groups.findIndex((g) => g.name.toLowerCase() === w.toLowerCase());
        if (i === tree.chosen) return;
        tree.show(i);
        cb.skillsChange?.(tree.chosen);
      },
      get chosen() {
        return tree.chosen;
      },
    },
    projects: {
      step: (by) => panels.step(by),
      show: (id) => panels.show(o.content.projects.findIndex((p) => p.id === id)),
    },
    stats: () => ({
      fps: Math.round(fps),
      calls: world.r.info.render.drawCalls,
      triangles: world.r.info.render.triangles,
      tier,
      share: governor.share,
    }),
    dispose: () => {
      off = true;
      stop.abort();
      hands?.dispose();
      play?.dispose();
      scroll?.dispose();
      world.dispose();
      own.forEach((e) => e.remove());
    },
  };
  return {
    handle,
    play: play!,
    world,
    line,
    arrival,
    rig,
    lead,
    pose,
    scroll,
    bench,
    frame,
    governor,
    skip: land,
    freeze: (v: boolean) => {
      frozen = v;
    },
    get fps() {
      return fps;
    },
  };
}

export type Built = Awaited<ReturnType<typeof build>>;
