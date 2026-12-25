import { files } from '../engine/files';
import { loadPath, type Path } from './path';
import { makePose, type Finder, type Pose } from './path-types';
/** Plays path files: the arrival, a flight, or one the owner made. Fires `keyreached` (detail: the key's number) and `finished`. The same second always gives the same camera. */
export class Player extends EventTarget {
  path: Path | null = null;
  time = 0;
  playing = false;
  private pose = makePose();
  private list: Path[] = [];
  private at = -1;
  private store = new Map<string, Path>();
  constructor(private find?: Finder) {
    super();
  }
  use(p: Path): void {
    this.path = p;
    this.time = Math.min(this.time, p.duration);
  }
  async load(name: string): Promise<Path> {
    let p = this.store.get(name);
    if (!p) this.store.set(name, (p = await loadPath(name, this.find)));
    this.use(p);
    return p;
  }
  async play(name?: string): Promise<void> {
    if (name) {
      await this.load(name);
      this.time = 0;
    }
    if (!this.path) return;
    if (this.time > this.path.duration - 0.05 && !this.path.file.loop) this.time = 0;
    this.at = this.key(this.time);
    this.playing = true;
  }
  /** Plays every path of the playlist file, one after another. `next` fires between two, so that whoever draws can cut or fade. */
  async playlist(url = `${files.base}paths/playlist.json`): Promise<string> {
    const r = await fetch(url);
    if (!r.ok) throw new Error(`The playlist is missing (${r.status})`);
    const f = (await r.json()) as { paths: string[]; between?: string };
    this.list = await Promise.all(f.paths.map((n) => loadPath(n, this.find)));
    const first = this.list.shift();
    if (first) {
      this.use(first);
      this.time = 0;
      await this.play();
    }
    return f.between ?? 'cut';
  }
  pause(): void {
    this.playing = false;
  }
  seek(s: number): void {
    if (this.path) {
      this.time = Math.min(this.path.duration, Math.max(0, s));
      this.at = this.key(this.time);
    }
  }
  stop(): void {
    this.playing = false;
    this.list = [];
    this.seek(0);
  }
  private key(t: number): number {
    let i = -1;
    for (const k of this.path?.file.keys ?? []) if (k.t <= t + 1e-6) i++;
    return i;
  }
  /** Moves the clock and gives the camera for the new moment, or null with nothing loaded. */
  update(dt: number): Pose | null {
    const p = this.path;
    if (!p) return null;
    if (this.playing) {
      this.time += dt;
      if (this.time >= p.duration) {
        if (p.file.loop) {
          this.time %= p.duration;
          this.at = -1;
        } else {
          this.time = p.duration;
          const next = this.list.shift();
          this.mark();
          if (next) {
            this.use(next);
            this.time = 0;
            this.at = -1;
            this.dispatchEvent(new Event('next'));
          } else {
            this.playing = false;
            this.dispatchEvent(new Event('finished'));
          }
        }
      }
      this.mark();
    }
    return (this.path ?? p).at(this.time, this.pose);
  }
  private mark(): void {
    const k = this.key(this.time);
    while (this.at < k) this.dispatchEvent(new CustomEvent('keyreached', { detail: ++this.at }));
  }
}
