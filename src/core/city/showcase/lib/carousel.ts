import { FIRST_ARRIVAL, HOLD, MOVE, SETTLED, clamp, easeInOut, easeOut, mod, prog } from './motion';

/** Card i's place at carousel position o: 0 in the middle, ±1 the neighbours, wrapped into −n/2 … n/2 */
export function slot(i: number, o: number, n: number) {
  let p = mod(i - o, n);
  if (p >= n / 2) p -= n;
  return p;
}

/**
 * Where the carousel is and which card is lit, on its own clock. The clock stops while the carousel is paused and
 * holding (so a paused card's count and hold timer freeze), but always runs through a move or a drag.
 *
 * Positions are unwrapped indices: +1 is the next card. While the carousel is dragged, `drag` is its position and
 * the lit card's edge light runs back to the top; on release it eases to the card it was let go near.
 */
export class Carousel {
  time = 0;
  from: number;
  to: number;
  dur = MOVE; // the current move's length (a release from a drag is shorter)
  start = FIRST_ARRIVAL - MOVE; // the first card "arrives" as the beam reaches it
  drag: number | null = null;
  replay = true; // whether the arriving card counts up (not after a drag: it was already on show)
  lit: number; // the card whose edge is lit (during a move or a drag: the one leaving)
  ignBefore = 0;
  splashBefore = 0;
  paused = false;
  readonly count: number;
  readonly still: boolean;

  constructor(count: number, still: boolean, first = 0) {
    this.count = count;
    this.still = still;
    this.from = this.to = first;
    this.lit = first;
    if (still) this.start = -100;
  }

  get arrived() {
    return this.start + this.dur;
  }
  dragging() {
    return this.drag !== null;
  }
  moving() {
    return this.dragging() || (this.time < this.arrived && this.from !== this.to);
  }
  /** the carousel's position: an index, not wrapped */
  pos() {
    if (this.drag !== null) return this.drag;
    return this.from + (this.to - this.from) * easeInOut(prog(this.time, this.start, this.arrived));
  }
  /** the card in the middle (during a move: the one arriving; during a drag: the nearest) */
  centre() {
    return mod(Math.round(this.drag ?? this.to), this.count);
  }
  /** the card whose edge is lit now */
  litCard() {
    return !this.dragging() && this.time >= this.arrived ? this.centre() : this.lit;
  }
  private retract(before: number) {
    return before * (1 - easeOut(prog(this.time, this.start, this.start + 0.35)));
  }
  /** 0 → 1: light running from the top centre round the lit card's outline; it runs back as the card leaves */
  ign() {
    if (this.dragging() || this.time < this.arrived) return this.retract(this.ignBefore);
    return easeOut(prog(this.time - this.arrived, 0, 0.93));
  }
  /** 0 → 1: the lit card's bottom edge glows */
  splash() {
    if (this.dragging() || this.time < this.arrived) return this.retract(this.splashBefore);
    return easeOut(prog(this.time - this.arrived, 0.63, 1.08));
  }
  /** the beam thins a little while the cards change places */
  beam() {
    if (this.dragging()) return 1 - 0.25 * prog(this.time, this.start, this.start + 0.3);
    if (this.from === this.to) return 1;
    return 1 - 0.3 * Math.sin(Math.PI * prog(this.time, this.start, this.arrived));
  }
  /** 0 → 1 through the hold, for the progress line */
  holdProgress() {
    return this.moving() ? 0 : clamp((this.time - this.arrived) / HOLD, 0, 1);
  }
  /** card i's own time: from 0 as it arrives in the middle (it resets as it starts to move in, still bent at the
   *  side); every other card, and every card while dragged, shows its settled face */
  cardTime(i: number) {
    if (this.still || this.dragging() || !this.replay || i !== this.centre()) return SETTLED;
    return clamp(this.time - this.arrived, -1, SETTLED);
  }

  /** the light starts to run back off the card that's leaving */
  private leave() {
    if (!this.moving()) this.lit = this.centre();
    this.ignBefore = this.ign();
    this.splashBefore = this.splash();
  }

  /** moves to target (an unwrapped index; +1 next, −1 previous) */
  go(target: number) {
    if (this.dragging() || target === this.to) return;
    if (this.still) {
      this.from = this.to = target;
      return;
    }
    this.leave();
    this.from = this.pos();
    this.to = target;
    this.start = this.time;
    this.dur = MOVE;
    this.replay = true;
  }

  /** moves the shortest way round to card i */
  goToIndex(i: number) {
    let d = mod(i - this.centre(), this.count);
    if (d > this.count / 2) d -= this.count;
    if (d) this.go(this.to + d);
  }

  /** a drag starts: the carousel stops where it is and follows the pointer */
  grab() {
    if (this.dragging()) return;
    const p = this.pos();
    if (!this.still) {
      this.leave();
      this.start = this.time;
    }
    this.drag = p;
  }

  /** the drag's position: where it was grabbed + delta (in cards) */
  dragTo(position: number) {
    if (this.dragging()) this.drag = position;
  }

  /** let go with a velocity (cards per second): eases to the card it lands near, a flick carries it on one */
  release(velocity: number) {
    if (this.drag === null) return;
    const from = this.drag;
    const fling = clamp(velocity * 0.22, -1, 1);
    const target = Math.round(from + fling);
    this.drag = null;
    if (this.still) {
      this.from = this.to = target;
      return;
    }
    this.ignBefore = this.ign();
    this.splashBefore = this.splash();
    this.from = from;
    this.to = target;
    this.start = this.time;
    this.dur = 0.45 + 0.4 * Math.min(1, Math.abs(target - from));
    this.replay = false;
  }

  /** advances the clock by dt s and moves on when a hold is over */
  tick(dt: number) {
    if (this.still) return;
    if (!this.paused || this.moving()) this.time += dt;
    if (!this.paused && !this.dragging() && this.time >= this.arrived + HOLD) this.go(this.to + 1);
  }
}
