import type { CityMood } from '../theme';
import { after, type Clip, clipUrl, type Cue, type FilmCut, lasts, type Rung } from './clips';
import { Larder } from './larder';
import { Choice } from './choice';
import type { Link, Playable, View } from './size';
import { Take } from './take';
import { JUMP_MS, LAP, MELT_MS, steer } from './timing';
import { Watch } from './watch';

/** ms in which one time of day turns into another. */
const FADE = 900;
/** Videos alive at once: phones have few decoders. */
const ALIVE = 3;
/** ms without the picture of the place the page is at, after which the still picture of it shows instead. */
const GAP = 250;
/** Seconds a clip gets to start before it is to be seen. */
const HEAD = 0.3;
/** ms before a clip that could not be played is tried again. */
const AGAIN = 4000;

export interface ReelOptions {
  mood: CityMood;
  cut: FilmCut;
  can: readonly Playable[];
  link: Link;
  view(): View;
  /** Something else has the computer busy: what the film drops now says nothing about it. */
  strained?(): boolean;
  /** The first picture of the film is on the page. */
  first(): void;
}

/** The film on the page: the clip that shows, the one that comes next, and for a moment the one that goes (ADR-146). */
export class Reel {
  private box = document.createElement('div');
  private takes: Take[] = [];
  private front: Take | null = null;
  private stop = new AbortController();
  private larder: Larder;
  private watch = new Watch();
  private mood: CityMood;
  private size: Choice;
  private z = 0;
  private stocked = '';
  /** The browser lets no video play by itself: the still pictures show until a touch or a key. */
  private barred = false;
  /** Even the lightest size stutters, or nothing can be played: the still pictures show for good. */
  private off = false;
  private poor = false;
  private hidden = false;
  private instant = false;
  private missing = 0;
  private broke = 0;

  /** `beside`: the element it is laid over. */
  constructor(
    beside: HTMLElement,
    private o: ReelOptions,
  ) {
    this.mood = o.mood;
    this.box.className = 'stage film';
    this.box.setAttribute('aria-hidden', 'true');
    beside.after(this.box);
    this.larder = new Larder(
      // the clip that shows may still be coming in beside it: then this is half the line, and says nothing
      (mbps) => !this.takes.some((t) => t.loading) && this.size.heard(mbps),
      (src) => this.takes.some((t) => t.src === src),
    );
    this.size = new Choice(o.cut, o.can, o.link, o.view, () => void (this.stocked = ''));
    if (!this.size.light) this.giveUp();
    const on = { signal: this.stop.signal, passive: true };
    for (const e of ['touchend', 'pointerdown', 'keydown'] as const)
      addEventListener(e, () => void (this.barred = false), on);
    document.addEventListener('visibilitychange', () => document.hidden && this.pause(), on);
  }

  /** The window has another size, or another shape. */
  fit(cut: FilmCut): void {
    this.size.pick(cut);
    if (!this.size.light) this.giveUp();
  }
  private url = (clip: Clip, rung: Rung): string => clipUrl(this.mood, rung, clip);
  private sizeAtHand(clip: Clip): Rung | null {
    const { right, light } = this.size;
    return [right, light].find((r) => r && this.larder.at(this.url(clip, r))) ?? null;
  }
  /** Clips are on their way: others should wait. */
  get fetching(): boolean {
    return !this.off && (this.larder.busy || (!!this.front && this.front.v.readyState < 4));
  }
  /** Can this way be flown? One that is not at hand is played from the line, unless that took too long before. */
  can(clip: Clip): boolean {
    return !this.off && !this.barred && !!this.front && (!this.poor || !!this.sizeAtHand(clip));
  }
  /**
   * Is the way not moving yet, or not any more, because its pictures are still coming? The page waits with it, and what
   * showed before goes on moving. `next`: the loop that takes over at its end.
   */
  waits({ clip, at }: Cue, next: Clip | null): boolean {
    const f = this.front;
    if (at === null || this.off || this.barred || !f) return false;
    return f.clip === clip ? !f.running : f.clip !== next;
  }
  /** The line is too slow to fly by: from now on only what is at hand is flown. */
  tooSlow(): void {
    this.poor = true;
  }

  private make(clip: Clip, rung = this.sizeAtHand(clip) ?? this.size.light!): Take {
    const idle = (t: Take): number => (t === this.front ? 2 : t.leaving ? 1 : 0);
    while (this.takes.length >= ALIVE)
      this.drop(this.takes.toSorted((a, b) => idle(a) - idle(b))[0]!);
    const url = this.url(clip, rung);
    const t = new Take(clip, this.mood, rung, this.larder.at(url) ?? url, this.box, {
      barred: () => {
        this.barred = true;
        this.cover(false, JUMP_MS);
      },
      broken: (b) => this.broken(b),
    });
    this.takes.push(t);
    return t;
  }
  private drop(t: Take): void {
    this.takes = this.takes.filter((x) => x !== t);
    if (this.front === t) this.front = null;
    t.dispose();
  }
  private broken(t: Take): void {
    if (!this.takes.includes(t)) return;
    if (!this.size.below(t.rung)) this.broke = performance.now();
    this.drop(t);
  }
  private fits = (t: Take): boolean => t.mood === this.mood && t.rung.cut === this.size.cut;
  private waiting(clip: Clip): Take | undefined {
    return this.takes.find(
      (t) => t !== this.front && !t.leaving && t.clip === clip && this.fits(t),
    );
  }

  /** Called with each picture of the page: what belongs to it now, and what comes after that. */
  follow(cue: Cue, next: Clip | null): void {
    if (this.off || this.barred || (this.broke && performance.now() - this.broke < AGAIN)) return;
    let { clip, at } = cue;
    // whoever turned another way left something behind that is not needed any more
    for (const t of this.takes)
      if (t !== this.front && !t.leaving && t.clip !== clip && t.clip !== next) this.drop(t);
    if (at !== null && next) {
      // the loop after a way is running before the way ends, and both move while they melt
      const left = lasts(clip) - at;
      const then = this.front?.clip === next ? this.front : (this.waiting(next) ?? this.make(next));
      if (left < LAP + HEAD) then.play();
      if (left < LAP && then.running) [clip, at] = [next, null];
    } else if (next && !this.waiting(next) && this.sizeAtHand(next) && this.takes.length < ALIVE)
      this.make(next);

    const f = this.front;
    const wrong = f?.clip !== clip || (at === null && !this.fits(f));
    if (wrong) this.bring(clip, at);
    else {
      this.missing = 0;
      if (!this.hidden && f.running && !this.box.classList.contains('is-on')) this.show();
      if (at === null) {
        f.play();
        this.improve(f);
      } else this.lead(f, at);
    }
    if (!wrong && at === null) this.keepUp(clip);
  }

  private lead(t: Take, at: number): void {
    const order = steer(t.time, at);
    if ('to' in order) t.seek(order.to);
    t.play('rate' in order ? order.rate : 1);
  }

  private bring(clip: Clip, at: number | null): void {
    const f = this.front;
    const t = this.waiting(clip) ?? this.make(clip);
    if (at !== null) {
      this.lead(t, at);
      // it has the line to itself until it shows
      if (t.loading && this.stocked) {
        this.stocked = '';
        this.larder.want([]);
      }
    } else {
      // always from its beginning: a loop has one key frame only, and a place in it is slow to find
      t.play();
    }
    if (t.running) return this.swap(t);
    this.missing ||= performance.now();
    // at the end of a way the picture is that of the loop already, and another time of day comes when it comes
    // and before a way begins that of the loop it leaves from
    const near = f && (at !== null || !f.loops || f.clip === clip);
    if (!near && performance.now() - this.missing > GAP) this.cover(false, JUMP_MS);
  }

  private swap(t: Take, ms?: number): void {
    const f = this.front;
    const both = f?.loops && t.loops;
    if (f?.clip === t.clip) ms ??= this.fits(f) ? MELT_MS : this.instant ? 0 : FADE;
    const unseen = !f || !this.box.classList.contains('is-on');
    for (const old of this.takes) if (old !== t && (old === f || old.leaving)) old.leaving = true;
    this.front = t;
    this.missing = this.broke = 0;
    this.instant = false;
    this.watch.begin(t.v);
    t.melt(unseen ? 0 : (ms ?? (both ? JUMP_MS : MELT_MS)), ++this.z, () => {
      for (const old of this.takes.filter((x) => x.leaving && x !== this.front)) this.drop(old);
    });
    if (!f) this.o.first();
    if (!this.hidden) this.cover(true, unseen && this.z > 1 ? JUMP_MS : undefined);
  }

  /** The right size takes over from the light one as soon as it is at hand: a melt shows less than a soft picture does. */
  private improve(f: Take): void {
    const { right } = this.size;
    if (!right || f.rung === right || !this.larder.at(this.url(f.clip, right))) return;
    const t = this.waiting(f.clip) ?? this.make(f.clip, right);
    t.play();
    if (t.running) this.swap(t);
  }

  /** Once the loop runs: fetches what comes next, and sees whether the device keeps up. */
  private keepUp(clip: Clip): void {
    const f = this.front!;
    const list = `${clip} ${this.mood}`;
    if (this.stocked !== list && f.v.readyState === 4) {
      this.stocked = list;
      const [way, ...rest] = after(Number(clip.split('-')[1]));
      const right = this.size.right!;
      const own = f.rung === right ? [] : [clip];
      this.larder.want([way!, ...own, ...rest].map((c) => this.url(c, right)));
    }
    if (this.o.strained?.()) return this.watch.begin(f.v);
    const bad = this.watch.look();
    if (bad === 'line') this.size.heard(this.size.light!.mbps, true);
    if (bad === 'device' && !this.size.below(f.rung)) this.giveUp();
  }

  private giveUp(): void {
    this.off = true;
    this.cover(false, JUMP_MS);
    this.larder.dispose();
    setTimeout(() => this.takes.forEach((t) => this.drop(t)), JUMP_MS);
  }

  /** The film covers the still picture under it, or lets it be seen. */
  private cover(on: boolean, ms?: number): void {
    this.box.style.transitionDuration = ms === undefined ? '' : `${ms}ms`;
    this.box.classList.toggle('is-on', on);
  }
  show(): void {
    this.hidden = false;
    if (this.front && !this.off && !this.barred) this.cover(true);
  }
  /** Something else shows in its place. */
  hide(): void {
    this.hidden = true;
    this.cover(false);
  }
  /** Does it show this clip, moving? Or none at all: then there is nothing to wait for. */
  at(clip: Clip): boolean {
    return this.off || this.barred || (this.front?.clip === clip && this.front.running);
  }
  pause(): void {
    for (const t of this.takes) t.v.pause();
    this.watch.pause();
  }

  setMood(mood: CityMood, instant = false): void {
    if (mood === this.mood) return;
    this.mood = mood;
    this.instant = instant;
    this.stocked = '';
  }

  dispose(): void {
    this.stop.abort();
    this.larder.dispose();
    for (const t of this.takes) t.dispose();
    this.takes = [];
    this.box.remove();
  }
}
