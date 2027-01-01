import { SECTIONS } from '../sections';
import { isRoll, landing, ROLL_TIME, standAt, standOf, STANDS, TOTAL } from './holds';
import { swipes } from './swipe';
const ROLLED = STANDS[standOf(1) + 1]!.from - STANDS[standOf(1)]!.to;
/** Seconds the thread takes over this much of the scroll; past several roles it hurries. */
const rollTime = (way: number): number =>
  Math.min(1.7 * ROLL_TIME, Math.max(0.5, (ROLL_TIME * way) / ROLLED));

/**
 * ms without a push after which the next one is a new one, and seconds of a flight that are always shown, to whoever pushes
 * and to whoever presses a key. People go on turning a wheel for a while without wanting anything by it.
 */
const PAUSE = 1000;
const SEEN = 2;
const SEEN_BY_KEY = 0.5;

/**
 * Page scroll is the only state: the scroll bar, keys and pinch zoom work as on any page.
 * Three wheel notches, or two swipes on a touchpad, the same way within 1.2 s of each other go on to the next stand: the next role at Experience, where the thread turns, and otherwise a flight to the next stop. One alone moves the page only inside its stand.
 * One swipe of a finger does the same (swipe.ts). Where a film is flown through, doing it again on the way lands at once.
 */
export class Scroller {
  /** Current place on the timeline, in screens. */
  T = 0;
  still = false;
  /** While the visitor flies or photographs, the page stands still. */
  paused = false;
  private flight: {
    from: number;
    to: number;
    t: number;
    time: number;
    /** The stand it ends at. */
    goal: number;
    nudge?: boolean;
  } | null = null;
  /** Another step asked for by key on the way: taken on arrival. */
  private more = 0;
  /** A new push has begun since the flight did. */
  private again = false;
  private count = 0;
  private last = 0;
  private dir = 0;
  private wheelAt = 0;
  private own = -1;
  private idle = 0;
  private stop = new AbortController();
  private busy = false;
  /** While the way in through the clouds plays, the page stands still. Whatever the visitor does hurries it along, and `next` remembers the stand they wanted to go to. */
  held = false;
  hurry: () => void = () => {};
  private next = -1;
  private chase: number | null = null;
  /**
   * A film (../../film) has pictures for some ways only. It answers here whether the one from a stand to the next is flown;
   * every other, and every jump by menu, number key or link, leads to its goal at once, and without the dark.
   */
  flies: ((from: number, to: number) => boolean) | null = null;
  release(): void {
    if (!this.held) return;
    this.held = false;
    const n = this.next;
    this.next = -1;
    if (n > 0) this.go(n);
  }
  /** `seconds` is how long each flight takes (`travelTimes`); `dark` is a sheet that covers the picture during a cut. */
  constructor(
    spacer: HTMLElement,
    private dark: HTMLElement,
    private seconds: readonly number[],
    private onChange: (section: number) => void,
    private onCut: (section: number) => void,
    /** False behind a film, which moves the page itself. */
    private leads = true,
  ) {
    if (!leads) return;
    const o = { signal: this.stop.signal };
    spacer.style.height = `${(TOTAL + 1) * 100}vh`;
    addEventListener('wheel', (e) => this.wheel(e), { ...o, passive: false });
    addEventListener('scroll', () => this.scrolled(), { ...o, passive: true });
    addEventListener('resize', () => this.write(this.T), o);
    addEventListener('keydown', (e) => this.key(e), o);
    swipes(
      {
        // at the very top a pull down is the browser's: it reloads the page
        free: (dir) => !this.paused && !this.covered && (dir > 0 || this.T > 0),
        go: (dir) => this.gesture(dir, 1),
      },
      this.stop.signal,
    );
  }
  /** A page or a dialog covers the city: it stays where it is, whatever the page below is told. */
  covered = false;
  private get unit(): number {
    return innerHeight;
  }
  private get stand(): number {
    return standAt(this.T);
  }
  /** Which section the page is in, or nearest to. */
  get section(): number {
    return STANDS[this.stand]!.section;
  }
  /** Where the page rests in the stand it is in, or nearest to. */
  get rest(): number {
    return STANDS[this.stand]!.rest;
  }
  /** Which way the page moves, and the stop it is being cut to, or -1. */
  get course(): { dir: 1 | -1; cut: number } {
    const f = this.flight;
    const d = f ? f.to - f.from : this.chase !== null ? this.chase - this.T : 1;
    return { dir: d < 0 ? -1 : 1, cut: this.cutting };
  }
  private cutting = -1;
  /** On the way between two stands, and not merely sliding inside one. */
  get flying(): boolean {
    return !!this.flight && !this.flight.nudge;
  }
  get resting(): boolean {
    return !this.flight && !this.busy && this.inside();
  }
  private inside(): boolean {
    const { from, to } = STANDS[this.stand]!;
    return this.T >= from - 0.002 && this.T <= to + 0.002;
  }
  private write(T: number): void {
    this.chase = null;
    this.T = Math.min(TOTAL, Math.max(0, T));
    const y = Math.round(this.T * this.unit);
    this.own = y;
    if (this.leads) scrollTo(0, y);
  }
  private scrolled(): void {
    if (this.paused || this.covered) {
      this.write(this.T);
      return;
    }
    const y = Math.round(scrollY);
    if (Math.abs(y - this.own) <= 1) return;
    const T = y / this.unit;
    if (this.held) {
      this.write(this.T);
      this.hurry();
      if (T > 0.3) this.next = Math.max(this.next, 1);
      return;
    }
    // a scroll bar, Page Down or a pinch moves the page at once; the camera follows quickly, but it flies there. Only a leap of several stops is a cut
    this.flight = null;
    this.own = y;
    this.idle = 0;
    if (this.flies) {
      const was = this.section;
      this.T = T;
      if (this.section !== was) this.onChange(this.section);
    } else if (this.still) this.T = T;
    else if (Math.abs(T - this.T) > 3.4) {
      this.busy = true;
      this.cutting = STANDS[standAt(T)]!.section;
      void this.veil(() => {
        this.busy = false;
        this.write(T);
        this.onCut(this.section);
      });
    } else this.chase = T;
  }
  /** Something lies over the city and was the one meant: a dialog, or a page of the site around it. */
  private over(e: Event): boolean {
    return !!(e.target as Element | null)?.closest?.('dialog,[role=dialog]');
  }
  private wheel(e: WheelEvent): void {
    // over a dialog the wheel is the dialog's; where it has nothing left to scroll, the browser would move the page below instead
    if (this.over(e)) {
      let n = e.target as Element | null;
      const s = Math.sign(e.deltaY);
      while (n && s) {
        const room = s > 0 ? n.scrollHeight - n.clientHeight - n.scrollTop > 1 : n.scrollTop > 0;
        if (room && /auto|scroll/.test(getComputedStyle(n).overflowY)) return;
        if (n.matches('dialog,[role=dialog]')) break;
        n = n.parentElement;
      }
      if (s && !e.ctrlKey) e.preventDefault();
      return;
    }
    if (this.paused) {
      if (!e.ctrlKey && !(e.target as Element).closest?.('.panel,#edit,dialog')) e.preventDefault();
      return;
    }
    if (e.ctrlKey || e.metaKey) return;
    const dir = Math.sign(e.deltaY);
    if (!dir) return;
    // a card that still has text to show scrolls first
    const card = (e.target as Element | null)?.closest?.<HTMLElement>('[data-scrolls]');
    if (
      card &&
      card.scrollHeight > card.clientHeight + 2 &&
      (dir > 0 ? card.scrollTop + card.clientHeight < card.scrollHeight - 2 : card.scrollTop > 1)
    ) {
      return;
    }
    // by when the wheel moved, not when we heard of it: a busy page must not split one swipe into two
    e.preventDefault();
    const now = e.timeStamp;
    const notch = e.deltaMode === 1 || Math.abs(e.deltaY) >= 90;
    const quiet = now - this.wheelAt;
    this.wheelAt = now;
    // a trackpad sends a long stream for one swipe: only the start of it counts
    if (!notch && quiet < 140) return;
    // a busy page hears of several notches in one event. Only a wheel moves in whole multiples of 120, so a touchpad's glide is not taken for many
    const turned = Math.abs((e as WheelEvent & { wheelDeltaY?: number }).wheelDeltaY ?? 0);
    const many = notch && turned % 120 === 0 ? Math.max(1, turned / 120) : 1;
    this.gesture(dir, notch ? 3 : 2, now, many);
  }
  private gesture(dir: number, need: number, now = performance.now(), many = 1): void {
    if (this.paused) return;
    // the short slide after a single notch is not a flight, and must not swallow the notches that follow
    if (this.held) {
      if (dir > 0 && (this.count += many) >= need) {
        this.count = 0;
        this.next = 1;
      }
      this.hurry();
      return;
    }
    if (this.busy) return;
    if (this.flight && !this.flight.nudge) {
      if (Math.sign(this.flight.to - this.flight.from) !== dir) this.go(this.flight.goal + dir);
      else this.hasten(need, now, many);
      return;
    }
    this.count = dir === this.dir && now - this.last < 1200 ? this.count + many : many;
    this.dir = dir;
    this.last = now;
    const k = this.stand;
    if (this.count >= need) {
      this.count = 0;
      this.again = false;
      this.go(k + dir);
      return;
    }
    const { from, to } = STANDS[k]!;
    this.nudge(Math.min(to, Math.max(from, this.T + dir * 0.16)));
  }
  /** Pushed on during the flight of a film, and not just with the rest of the push that began it: whoever does that wants to be there. */
  private hasten(need: number, now: number, many: number): void {
    if (now - this.last > PAUSE) {
      this.again = true;
      this.count = 0;
    }
    this.last = now;
    if (this.again && (this.count += many) >= need) this.cutShort(SEEN);
  }
  /** Ends a film's flight at its goal. Between two roles there is hardly anything to cut short. */
  cutShort(seen = 0): boolean {
    const f = this.flight;
    if (!this.flies || !f || f.t < seen || f.to < f.from || isRoll(f.goal - 1)) return false;
    this.count = 0;
    this.go(f.goal, false, true);
    return true;
  }
  private nudge(to: number): void {
    this.flight = { from: this.T, to, t: 0, time: 0.35, goal: this.stand, nudge: true };
  }
  /** Goes to a section: at Experience to its newest role. */
  fly(section: number, instant = false): void {
    this.go(standOf(Math.min(SECTIONS.length - 1, Math.max(0, section))), instant, true);
  }
  /** One stand on or back, by key. Asked for on the way there, it follows on arrival. */
  step(by: 1 | -1): void {
    if (this.paused || this.busy) return;
    const f = this.flight;
    if (!f || f.nudge) this.go(this.stand + by);
    else if (Math.sign(f.to - f.from) === by) {
      if (!this.cutShort(SEEN_BY_KEY)) this.more = by;
    } else this.go(f.goal + by);
  }
  /**
   * Goes to a stand. The next section is reached by its whole flight, in the seconds given for it, and another role by turning the thread, either way.
   * Anything else, a section backwards or several away, is a cut through dark to the last seconds of its own approach: nobody should fly backwards.
   */
  private go(k: number, instant = false, jump = false): void {
    k = Math.min(STANDS.length - 1, Math.max(0, k));
    this.more = 0;
    if (this.held && !instant && !this.still) {
      if (k < 2) {
        this.next = k;
        this.hurry();
        return;
      }
      this.held = false;
    }
    const goal = STANDS[k]!;
    if (instant) {
      this.flight = null;
      this.write(goal.rest);
      this.onChange(goal.section);
      return;
    }
    const k0 = this.stand;
    const here = STANDS[k0]!;
    const inside = this.inside();
    if (k === k0 && inside) return;
    if (this.still) {
      this.flight = null;
      this.cutting = goal.section;
      void this.veil(() => this.write(goal.rest));
      this.onChange(goal.section);
      return;
    }
    if (this.flies && (jump || !inside || !this.flies(k0, k))) {
      this.flight = null;
      this.write(goal.rest);
      this.onCut(goal.section);
      this.onChange(goal.section);
      return;
    }
    // among the roles nothing is ever cut: the thread turns past those in between
    const between = this.T > here.to ? k0 : k0 - 1;
    if (goal.section === here.section && (inside || isRoll(between))) {
      const on = goal.from > this.T;
      const from = !inside ? this.T : on ? here.to : here.from;
      const to = on ? goal.from : goal.to;
      this.write(from);
      this.flight = { from, to, t: 0, time: rollTime(Math.abs(to - from)), goal: k };
      return;
    }
    // on the way already, or turning back: carry on along the same flight
    if (!inside && (k === between || k === between + 1)) {
      const a = STANDS[between]!.to;
      const b = STANDS[between + 1]!.from;
      const from = this.T;
      const to = k === between ? a : b;
      const whole = this.seconds[STANDS[between]!.section]!;
      this.flight = {
        from,
        to,
        t: 0,
        time: Math.max(0.5, (whole * Math.abs(to - from)) / (b - a)) * (k === between ? 0.6 : 1),
        goal: k,
      };
      return;
    }
    // the view does not change inside a stand, so the page may step to its edge unseen and lose no time
    if (k === k0 + 1 && inside) {
      this.write(here.to);
      const time = this.seconds[here.section]!;
      this.flight = { from: here.to, to: goal.from, t: 0, time, goal: k };
      return;
    }
    this.flight = null;
    this.busy = true;
    this.cutting = goal.section;
    void this.veil(() => {
      this.busy = false;
      this.land(k);
    });
  }
  /** Begins the last seconds of a section's own approach. One of its later roles has none: whoever comes back from Projects finds the oldest one standing there. */
  private land(k: number): void {
    const { section, role, from: to, rest } = STANDS[k]!;
    if (!section || role || this.still) {
      this.write(rest);
      this.onCut(section);
      this.onChange(section);
      return;
    }
    const whole = this.seconds[section - 1]!;
    const time = landing(whole);
    const from = to - ((to - STANDS[k - 1]!.to) * time) / whole;
    this.write(from);
    this.onCut(section);
    this.flight = { from, to, t: 0, time, goal: k };
  }
  /** Gives the page back after a flight, behind a dark moment: at exactly the place it was left, or landing at another stop. */
  resume(section: number, swap: () => void): void {
    this.busy = true;
    this.cutting = section >= 0 ? section : this.section;
    void this.veil(() => {
      this.busy = this.paused = false;
      swap();
      if (section >= 0) this.land(standOf(section));
      else this.onCut(this.section);
    });
  }
  /** Puts page and camera at a place on the timeline at once: for tests and links. */
  jump(T: number): void {
    this.flight = null;
    this.write(T);
    this.onChange(this.section);
  }
  /** Runs `swap` while the page is dark. */
  private async veil(swap: () => void): Promise<void> {
    const v = this.dark;
    const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
    v.style.opacity = '1';
    await wait(320);
    this.cutting = -1;
    swap();
    await wait(90);
    v.style.opacity = '0';
  }
  private key(e: KeyboardEvent): void {
    if (
      this.paused ||
      e.altKey ||
      e.ctrlKey ||
      e.metaKey ||
      (e.target as Element).closest('input,textarea,[contenteditable]') ||
      this.over(e)
    ) {
      return;
    }
    const n = +e.key;
    if (n >= 1 && n <= SECTIONS.length) this.fly(n - 1);
  }
  update(dt: number): void {
    const f = this.flight;
    if (f) {
      f.t = Math.min(f.time, f.t + dt);
      const u = f.t / f.time;
      this.write(f.from + (f.to - f.from) * (f.nudge ? 1 - (1 - u) ** 3 : u));
      if (f.t >= f.time) {
        this.flight = null;
        if (!f.nudge) {
          const { rest, section } = STANDS[f.goal]!;
          const { more } = this;
          this.write(rest);
          this.onChange(section);
          if (more) this.go(f.goal + more);
        }
      }
      return;
    }
    if (this.chase !== null) {
      const d = this.chase - this.T;
      const s =
        Math.sign(d) *
        Math.min(Math.abs(d), Math.max(0.004, Math.abs(d) * (1 - Math.exp(-dt * 5)), 0), dt * 1.5);
      this.T += s;
      this.idle = 0;
      if (Math.abs(this.chase - this.T) < 0.003) {
        this.T = this.chase;
        this.chase = null;
      }
      return;
    }
    // left between two stands, the page goes on to the nearer one
    this.idle += dt;
    if (this.idle > 0.7 && !this.busy && !this.inside()) this.go(this.stand);
  }
  dispose(): void {
    this.stop.abort();
  }
}
