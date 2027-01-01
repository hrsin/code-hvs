import type { FilmCut, Rung } from './clips';
import { lightest, type Link, type Playable, sizeFor, type View } from './size';

/** The sizes in use: the light one everything can begin with, and the right one. Chosen again as device and line show what they can. */
export class Choice {
  light: Rung | null = null;
  right: Rung | null = null;
  /** Pixels a size must stay below, after a larger one stuttered. */
  private under = Infinity;
  private speed = 0;

  /** `changed`: everything fetched ahead is of the wrong size now. */
  constructor(
    public cut: FilmCut,
    private can: readonly Playable[],
    private link: Link,
    private view: () => View,
    private changed: () => void,
  ) {
    this.pick();
  }

  pick(cut = this.cut): void {
    this.cut = cut;
    const light = lightest(this.can, cut, this.link);
    const right = sizeFor(this.can, cut, this.view(), this.link, this.under);
    if (light === this.light && right === this.right) return;
    this.light = light;
    this.right = right;
    this.changed();
  }
  /**
   * A clip came in at so many megabits a second. What the browser said before was a guess, and a new browser guesses
   * low: what has been measured counts, either way. `surely`: the picture stood still for want of data.
   */
  heard(mbps: number, surely = false): void {
    this.speed = surely || !this.speed ? mbps : (this.speed + mbps) / 2;
    this.link = { saveData: this.link.saveData, downlink: this.speed };
    this.pick();
  }
  /** This size stutters or does not play. False: there is none below it. */
  below(r: Rung): boolean {
    if (r === this.light) return false;
    this.under = r.w * r.h;
    this.pick();
    return true;
  }
}
