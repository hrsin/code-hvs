import type { FilmCut, Rung } from './clips';
import { lightest, type Link, type Playable, sizeFor, type View } from './size';

/** The sizes in use: the light one everything can begin with, and the right one. Chosen again as device and line show what they can. */
export class Choice {
  light: Rung | null = null;
  right: Rung | null = null;
  /** Pixels a size must stay below, after a larger one stuttered. */
  private under = Infinity;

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
  /** A clip came in at so many megabits a second. */
  heard(mbps: number): void {
    if (!this.right || mbps > this.right.mbps * 1.3) return;
    this.link = { ...this.link, downlink: mbps };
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
