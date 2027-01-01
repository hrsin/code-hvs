/** Bytes of clips kept at hand. Beyond it the ones wanted longest ago go. */
const ROOM = 120e6;
/** A smaller file says more about the delay of a line than about its width. */
const TELLING = 400e3;

/**
 * Clips fetched ahead, whole and one after another, so that a flight never waits for the line. What has been fetched is
 * played from memory.
 */
export class Larder {
  private have = new Map<string, { src: string; size: number }>();
  private list: string[] = [];
  private job: { url: string; stop: AbortController } | null = null;
  private bad = new Set<string>();

  /** `heard`: how many megabits a second a clip came in at. `used`: is this one being played? */
  constructor(
    private heard: (mbps: number) => void,
    private used: (src: string) => boolean,
  ) {}

  /** Is something on its way? */
  get busy(): boolean {
    return !!this.job;
  }
  /** The address in memory. */
  at(url: string): string | undefined {
    return this.have.get(url)?.src;
  }

  /** These, in this order. Something else that is still on its way is called off. */
  want(urls: string[]): void {
    this.list = urls;
    for (const u of urls.toReversed()) {
      const kept = this.have.get(u);
      if (!kept) continue;
      this.have.delete(u); // to the end: the last to go
      this.have.set(u, kept);
    }
    if (this.job && !urls.includes(this.job.url)) this.job.stop.abort();
    void this.next();
  }

  private async next(): Promise<void> {
    if (this.job) return;
    const url = this.list.find((u) => !this.have.has(u) && !this.bad.has(u));
    if (!url) return;
    const job = (this.job = { url, stop: new AbortController() });
    try {
      const began = performance.now();
      const r = await fetch(url, { priority: 'low', signal: job.stop.signal });
      if (!r.ok) throw new Error(`${url} answered ${r.status}`);
      const clip = await r.blob();
      job.stop.signal.throwIfAborted();
      this.have.set(url, { src: URL.createObjectURL(clip), size: clip.size });
      this.makeRoom();
      if (clip.size > TELLING)
        this.heard((clip.size * 8) / 1000 / Math.max(1, performance.now() - began));
    } catch {
      if (!job.stop.signal.aborted) this.bad.add(url); // not again: it is played from the line, if at all
    }
    this.job = null;
    void this.next();
  }

  private makeRoom(): void {
    let all = 0;
    for (const { size } of this.have.values()) all += size;
    for (const [url, { src, size }] of this.have) {
      if (all <= ROOM) return;
      if (this.list.includes(url) || this.used(src)) continue;
      URL.revokeObjectURL(src);
      this.have.delete(url);
      all -= size;
    }
  }

  dispose(): void {
    this.list = [];
    this.job?.stop.abort();
    for (const { src } of this.have.values()) URL.revokeObjectURL(src);
    this.have.clear();
  }
}
