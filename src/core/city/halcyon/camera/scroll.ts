import { SECTIONS } from '../sections';
import { HOLD, holdRange, holdRest, LANDING, TOTAL } from './holds';
import { swipes } from './swipe';
/** The stop that a place on the timeline is in, or nearest to. */
function nearest(T: number): number {
  let best = 0;
  let d = 1e9;
  HOLD.forEach((_, i) => {
    const [a, b] = holdRange(i);
    const e = T < a ? a - T : T > b ? T - b : 0;
    if (e < d) {
      d = e;
      best = i;
    }
  });
  return best;
}
/**
 * Page scroll is the only state: the scroll bar, keys and pinch zoom work as on any page.
 * Three wheel notches, or two swipes on a touchpad, the same way within 1.2 s of each other fly to the next stop. One alone moves the page only inside its stop.
 * One swipe of a finger is a stop (swipe.ts).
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
    goal: number;
    nudge?: boolean;
  } | null = null;
  private count = 0;
  private last = 0;
  private dir = 0;
  private wheelAt = 0;
  private own = -1;
  private idle = 0;
  private stop = new AbortController();
  private busy = false;
  /** While the way in through the clouds plays, the page stands still. Whatever the visitor does hurries it along, and `next` remembers where they wanted to go. */
  held = false;
  hurry: () => void = () => {};
  private next = -1;
  private chase: number | null = null;
  release(): void {
    if (!this.held) return;
    this.held = false;
    const n = this.next;
    this.next = -1;
    if (n > 0) this.fly(n);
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
  /** Which stop the page is in, or nearest to. */
  get section(): number {
    return nearest(this.T);
  }
  /** Which way the page moves, and the stop it is being cut to, or -1. */
  get course(): { dir: 1 | -1; cut: number } {
    const f = this.flight;
    const d = f ? f.to - f.from : this.chase !== null ? this.chase - this.T : 1;
    return { dir: d < 0 ? -1 : 1, cut: this.cutting };
  }
  private cutting = -1;
  get resting(): boolean {
    return !this.flight && !this.busy && this.inside();
  }
  private inside(): boolean {
    const [a, b] = holdRange(this.section);
    return this.T >= a - 0.002 && this.T <= b + 0.002;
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
    if (this.still) this.T = T;
    else if (Math.abs(T - this.T) > 3.4) {
      this.busy = true;
      this.cutting = nearest(T);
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
      if (Math.sign(this.flight.to - this.flight.from) !== dir) this.fly(this.flight.goal + dir);
      return;
    }
    this.count = dir === this.dir && now - this.last < 1200 ? this.count + many : many;
    this.dir = dir;
    this.last = now;
    const i = this.section;
    if (this.count >= need) {
      this.count = 0;
      this.fly(i + dir);
      return;
    }
    const [a, b] = holdRange(i);
    this.nudge(Math.min(b, Math.max(a, this.T + dir * 0.16)));
  }
  private nudge(to: number): void {
    this.flight = { from: this.T, to, t: 0, time: 0.35, goal: this.section, nudge: true };
  }
  /**
   * Goes to a stop. The next one is reached by its whole flight, in the seconds given for it.
   * Anything else, backwards or several stops away, is a cut through dark to the last seconds of that stop's own approach: nobody should fly backwards.
   */
  fly(i: number, instant = false): void {
    i = Math.min(SECTIONS.length - 1, Math.max(0, i));
    if (this.held && !instant && !this.still) {
      if (i < 2) {
        this.next = i;
        this.hurry();
        return;
      }
      this.held = false;
    }
    const here = this.section;
    if (instant) {
      this.flight = null;
      this.write(holdRest(i));
      this.onChange(i);
      return;
    }
    if (this.still) {
      this.flight = null;
      this.cutting = i;
      void this.veil(() => this.write(holdRest(i)));
      this.onChange(i);
      return;
    }
    const inside = this.inside();
    const [a, b] = holdRange(i);
    if (i === here && inside) return;
    // on the way already, or turning back: carry on along the same flight
    const leg = this.T > holdRange(here)[1] ? here : here - 1;
    if (!inside && (i === leg || i === leg + 1)) {
      const from = this.T;
      const to = i === leg ? b : a;
      const whole = holdRange(leg + 1)[0] - holdRange(leg)[1];
      this.flight = {
        from,
        to,
        t: 0,
        time:
          Math.max(0.5, (this.seconds[leg]! * Math.abs(to - from)) / whole) * (i === leg ? 0.6 : 1),
        goal: i,
      };
      return;
    }
    // the view does not change inside a stop, so the page may step to its edge unseen and lose no time
    if (i === here + 1 && inside) {
      const from = holdRange(here)[1];
      this.write(from);
      this.flight = { from, to: a, t: 0, time: this.seconds[here]!, goal: i };
      return;
    }
    this.flight = null;
    this.busy = true;
    this.cutting = i;
    void this.veil(() => {
      this.busy = false;
      this.land(i);
    });
  }
  /** Begins the last seconds of a stop's own approach. */
  private land(i: number): void {
    const [a] = holdRange(i);
    if (i === 0 || this.still) {
      this.write(i ? holdRest(i) : 0);
      this.onCut(i);
      this.onChange(i);
      return;
    }
    const whole = a - holdRange(i - 1)[1];
    const from = a - (whole * LANDING) / this.seconds[i - 1]!;
    this.write(from);
    this.onCut(i);
    this.flight = { from, to: a, t: 0, time: LANDING, goal: i };
  }
  /** Gives the page back after a flight, behind a dark moment: at exactly the place it was left, or landing at another stop. */
  resume(section: number, swap: () => void): void {
    this.busy = true;
    this.cutting = section >= 0 ? section : this.section;
    void this.veil(() => {
      this.busy = this.paused = false;
      swap();
      if (section >= 0) this.land(section);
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
          this.write(holdRest(f.goal));
          this.onChange(f.goal);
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
    // left between two stops, the page goes on to the nearer one
    this.idle += dt;
    if (this.idle > 0.7 && !this.busy && !this.inside()) this.fly(this.section);
  }
  dispose(): void {
    this.stop.abort();
  }
}
