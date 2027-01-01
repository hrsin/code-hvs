import { struggles } from './size';

/** ms between two looks at how many pictures were left out. */
const EVERY = 3000;
/** Looks in a row that must be bad: one may be the page's own work. */
const TWICE = 2;
/** ms of standing still for want of data, all in all, after which the line is too slow. */
const STALLED = 700;

/** Watches the video that shows: does the device keep up, and the line? */
export class Watch {
  private v: HTMLVideoElement | null = null;
  private dropped = 0;
  private total = 0;
  private next = 0;
  private last = 0;
  private stalled = 0;
  private bad = 0;

  begin(v: HTMLVideoElement): void {
    this.v = v;
    this.stalled = this.bad = 0;
    this.pause();
  }
  /** What happens before the next look does not count. */
  pause(): void {
    this.next = this.last = 0;
  }

  look(now = performance.now()): 'device' | 'line' | null {
    const { v } = this;
    if (!v || document.hidden) return null;
    if (this.last && !v.paused && !v.seeking && v.readyState < 3) this.stalled += now - this.last;
    this.last = now;
    if (this.stalled > STALLED) {
      this.stalled = 0;
      return 'line';
    }
    if (now < this.next) return null;
    const q = v.getVideoPlaybackQuality?.();
    if (!q) return null;
    const [dropped, total] = [q.droppedVideoFrames - this.dropped, q.totalVideoFrames - this.total];
    const counts = this.next > 0;
    this.dropped = q.droppedVideoFrames;
    this.total = q.totalVideoFrames;
    this.next = now + EVERY;
    if (!counts) return null;
    this.bad = struggles(dropped, total) ? this.bad + 1 : 0;
    if (this.bad < TWICE) return null;
    this.bad = 0;
    return 'device';
  }
}
