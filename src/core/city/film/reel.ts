import type { CityMood } from '../theme';
import { filmSources } from './choose';
import { type FilmCut, steer } from './timing';

/** ms in which one time of day turns into another */
const FADE = 900;

/** The film on the page: one video element, and for a moment a second one while the time of day changes. */
export class Reel {
  private v: HTMLVideoElement;
  private next: HTMLVideoElement | null = null;
  private stop = new AbortController();
  /** The browser lets no video play by itself (a phone saving power): it is moved picture by picture until a touch. */
  private barred = false;
  private hidden = false;

  /** `under`: the element it is laid over. */
  constructor(
    private under: HTMLElement,
    private mood: CityMood,
    private cut: FilmCut = 'tall',
  ) {
    this.v = this.make(mood);
    addEventListener('touchend', () => void (this.barred = false), {
      signal: this.stop.signal,
      passive: true,
    });
  }

  private make(mood: CityMood): HTMLVideoElement {
    const v = document.createElement('video');
    v.className = 'stage film';
    v.muted = v.playsInline = true;
    v.preload = 'auto';
    v.disablePictureInPicture = true;
    v.setAttribute('aria-hidden', 'true');
    v.tabIndex = -1;
    for (const s of filmSources(mood, this.cut))
      v.append(Object.assign(document.createElement('source'), s));
    (this.next ?? this.v ?? this.under).after(v);
    return v;
  }

  /** Resolves with the first picture. */
  ready(): Promise<void> {
    const { v } = this;
    this.play(1); // iOS loads nothing before it is asked to play
    return new Promise((ok, no) => {
      const o = { once: true, signal: this.stop.signal };
      v.addEventListener('loadeddata', () => ok(), o);
      // each source tells of its own failure; after the last there is nothing left to try
      const last = v.lastElementChild!;
      last.addEventListener('error', () => no(new Error('The film of the city did not load')), o);
      if (v.readyState >= 2) ok();
    });
  }

  show(): void {
    this.hidden = false;
    this.v.classList.add('is-on');
  }
  /** Something else shows in its place. */
  hide(): void {
    this.hidden = true;
    this.v.classList.remove('is-on');
  }

  /** Playing, but without the pictures to go on: whoever scrolls should wait for it. */
  get waiting(): boolean {
    return !this.v.paused && !this.v.seeking && this.v.readyState < 3;
  }

  /** Does it show this part of the film already? */
  at([from, to]: [number, number]): boolean {
    const { currentTime: t, seeking } = this.v;
    return !seeking && t > from - 0.3 && t < to + 0.3;
  }

  /** `pace`: how fast the film runs here when it is neither early nor late. */
  follow(part: [number, number], moving: boolean, pace = 1): void {
    const { v } = this;
    const order = steer(v.currentTime, part, moving, pace);
    if (order.do === 'seek') this.seek(order.to);
    else if (order.do === 'pause') v.pause();
    else if (this.barred) this.seek(part[1] > part[0] ? part[0] : part[1]);
    else this.play(order.rate);
  }

  pause(): void {
    this.v.pause();
  }

  /** One at a time: a phone that is asked again before it has found a picture never shows any. */
  private seek(to: number): void {
    const { v } = this;
    v.pause();
    if (!v.seeking && Math.abs(v.currentTime - to) > 0.02) v.currentTime = to;
  }

  private play(rate: number): void {
    const { v } = this;
    if (Math.abs(v.playbackRate - rate) > 0.05) v.playbackRate = rate;
    if (!v.paused) return;
    v.play().catch((e: unknown) => {
      if (e instanceof DOMException && e.name === 'NotAllowedError') this.barred = true;
    });
  }

  setMood(mood: CityMood, instant = false): void {
    if (mood === this.mood) return;
    this.mood = mood;
    this.next?.remove();
    const v = (this.next = this.make(mood));
    const o = { once: true, signal: this.stop.signal };
    v.addEventListener('loadedmetadata', () => void (v.currentTime = this.v.currentTime), o);
    v.addEventListener(
      'seeked',
      () => {
        if (this.next !== v) return;
        const old = this.v;
        this.v = v;
        this.next = null;
        if (instant) v.style.transition = 'none';
        if (!this.hidden) v.classList.add('is-on');
        setTimeout(
          () => {
            old.pause();
            old.remove();
          },
          instant ? 0 : FADE,
        );
      },
      o,
    );
    v.load();
  }

  dispose(): void {
    this.stop.abort();
    for (const v of [this.v, this.next]) {
      if (!v) continue;
      v.pause();
      v.replaceChildren();
      v.load(); // gives the decoder back
      v.remove();
    }
  }
}
