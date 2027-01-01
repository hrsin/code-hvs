import type { CityMood } from '../theme';
import type { Clip, Rung } from './clips';

/** What a take tells the reel: it may not play by itself (a phone saving power), or it cannot be played. */
export interface TakeEvents {
  barred(): void;
  broken(t: Take): void;
}

/** One clip in one video element, unseen until it is melted in. */
export class Take {
  readonly v: HTMLVideoElement;
  /** Under another one that is melting in over it; then it goes. */
  leaving = false;

  constructor(
    readonly clip: Clip,
    readonly mood: CityMood,
    readonly rung: Rung,
    readonly src: string,
    box: HTMLElement,
    private on: TakeEvents,
  ) {
    const v = (this.v = document.createElement('video'));
    v.muted = v.playsInline = true;
    v.loop = this.loops;
    v.preload = 'auto';
    v.disablePictureInPicture = true;
    v.tabIndex = -1;
    v.style.opacity = '0';
    v.addEventListener('error', () => on.broken(this), { once: true });
    v.src = src;
    box.append(v);
  }

  get loops(): boolean {
    return this.clip.startsWith('stand');
  }
  get time(): number {
    return this.v.currentTime;
  }
  /** It is still coming in over the line. */
  get loading(): boolean {
    return (
      !this.src.startsWith('blob:') && this.v.networkState === HTMLMediaElement.NETWORK_LOADING
    );
  }
  /** It moves, and has the pictures to go on. */
  get running(): boolean {
    const { paused, seeking, readyState, currentTime } = this.v;
    return !paused && !seeking && readyState >= 3 && currentTime > 0;
  }

  play(rate = 1): void {
    const { v } = this;
    if (Math.abs(v.playbackRate - rate) > 0.04) v.playbackRate = rate;
    if (!v.paused || v.ended) return;
    v.play().catch((e: unknown) => {
      if (e instanceof DOMException && e.name === 'NotAllowedError') this.on.barred();
    });
  }

  /** One at a time: a phone that is asked again before it has found a picture never shows any. */
  seek(to: number): void {
    if (!this.v.seeking && this.v.readyState >= 1) this.v.currentTime = to;
  }

  /** Comes in over what has shown until now. */
  melt(ms: number, z: number, done: () => void): void {
    const { v } = this;
    v.style.zIndex = String(z);
    v.style.opacity = '1';
    if (!ms || !v.animate) return done();
    v.animate([{ opacity: 0 }, { opacity: 1 }], ms).finished.then(done, () => {});
  }

  dispose(): void {
    const { v } = this;
    v.pause();
    v.removeAttribute('src');
    v.load(); // gives the decoder back
    v.remove();
  }
}
