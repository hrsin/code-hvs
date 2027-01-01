/** Steps of resolution, as shares of the tier's own, and frames in one judgement. */
const STEPS = [1, 0.9, 0.8, 0.71, 0.62] as const;
const WINDOW = 45;
/** Milliseconds a frame may take before something is given up, and under which something may be tried again. */
const SLOW = 19.5;
const FINE = 17.4;
/**
 * Keeps the picture moving. When frames run slow it lowers the resolution, a step at a time, and only at the bottom of that ladder asks for a lighter tier.
 * It judges by the middle frame of a window, so a single hitch or a background tab changes nothing. A step up that fails is not tried again for a minute.
 */
export class Governor {
  private list: number[] = [];
  private at = 0;
  private good = 0;
  private wait = 0;
  private since = 1e9;
  constructor(
    private slow: { scale(share: number): void; lighter(): boolean },
    private floor: number = STEPS.length - 1,
  ) {}
  get share(): number {
    return STEPS[this.at]!;
  }
  /** Gives up everything there is to give up, and tries nothing better for a minute. */
  lowest(): void {
    while (this.slow.lighter());
    this.at = this.floor;
    this.slow.scale(this.share);
    this.list.length = this.good = 0;
    this.wait = 60000;
  }
  /** `ms` is the time since the last frame. */
  frame(ms: number): void {
    if (ms > 250) {
      this.list.length = 0;
      return;
    }
    this.list.push(ms);
    this.wait = Math.max(0, this.wait - ms);
    this.since += ms;
    if (this.list.length < WINDOW) return;
    const mid = this.list.sort((a, b) => a - b)[WINDOW >> 1]!;
    this.list.length = 0;
    if (mid > SLOW) {
      this.good = 0;
      if (this.since < 6000) this.wait = 60000;
      if (this.at < this.floor) this.slow.scale(STEPS[++this.at]!);
      else if (this.slow.lighter()) {
        this.at = Math.max(0, this.at - 1);
        this.slow.scale(this.share);
      }
    } else if (mid < FINE && this.at > 0 && this.wait <= 0) {
      this.good += WINDOW * mid;
      if (this.good > 9000) {
        this.good = 0;
        this.since = 0;
        this.slow.scale(STEPS[--this.at]!);
      }
    } else this.good = 0;
  }
}
