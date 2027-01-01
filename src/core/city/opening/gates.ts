import { backAt, FORWARD, HURRY, LIGHT_APART, lightsAt, type Tempo } from './tempo';
import { wordWay } from './way';

/** The leaves are heavy: slow to start, and slow to stop. */
const HEAVY = 'cubic-bezier(0.72, 0, 0.14, 1)';
/** the share of the leaves' way after which the name is there, and the page's own headline takes over under it */
const LANDS = 0.86;

export interface GatesOptions {
  tempo: Tempo;
  /** how far the city is */
  read(): { progress: number; ready: boolean };
  /** the page's own headline and its lines, a word to a line: there the name goes */
  home(): { headline: HTMLElement; lines: HTMLElement[] } | null;
  /** metres to stand the camera behind its place */
  back(metres: number): void;
  /** the leaves begin to move */
  parting(): void;
  /** the gates have gone */
  over(): void;
}

/**
 * Runs the gates a first visit begins with (ADR-138), in the page the server sent (Gates.astro): their fan lights up as
 * the city is built, a line of light runs down the seam, and the leaves slide apart while the name leaves its plate for
 * its place on the page. All of it is moved by the compositor: building the city keeps the page itself too busy.
 */
export function runGates(el: HTMLElement, o: GatesOptions): { open(): void; dispose(): void } {
  const find = (s: string): HTMLElement[] => [...el.querySelectorAll<HTMLElement>(s)];
  const lights = find('.gates__light'); // one leaf's, and then the other's
  const halos = find('.gates__halo');
  const pairs = lights.length / 2;
  const running: Animation[] = [];
  let raf = 0;
  let began = 0; // when it was first seen: a tab in the background has not begun
  let struck = 0;
  let parted = 0;
  let over = false;
  let lit = 0;
  let last = 0;

  const show = (): void => {
    lights.forEach((l, i) => {
      const at = i % pairs;
      l.dataset.lit = at < lit ? 'on' : at === lit ? 'next' : '';
    });
    for (const h of halos) h.style.opacity = (lit / pairs).toFixed(2);
  };
  const move = (e: HTMLElement, to: Keyframe[], how: KeyframeAnimationOptions): Animation => {
    const a = e.animate(to, { fill: 'both', ...how });
    running.push(a);
    return a;
  };

  /** The name goes from its plate to the headline, word by word, and the headline takes over there. */
  const carry = (ms: number): void => {
    const home = o.home();
    const words = find('.gates__word');
    const name = find('.gates__name')[0]!;
    if (!home || home.lines.length !== words.length || !home.lines[0]!.offsetWidth) {
      move(name, [{ opacity: 1 }, { opacity: 0 }], { duration: ms / 2 });
      return;
    }
    const ways = words.map((w, i) =>
      wordWay(w.getBoundingClientRect(), home.lines[i]!.getBoundingClientRect(), i === 0),
    );
    words.forEach((w, i) => move(w, ways[i]!, { duration: ms * LANDS }));
    // by day the headline is dark on a bright sky: the lit letters go out on the way
    if (getComputedStyle(find('.gates__ink')[0]!).display !== 'none') {
      const turn = { delay: ms * 0.36, duration: ms * 0.24 };
      for (const e of find('.gates__lit')) move(e, [{ opacity: 1 }, { opacity: 0 }], turn);
      for (const e of find('.gates__ink')) move(e, [{ opacity: 0 }, { opacity: 1 }], turn);
    }
    const lands = ms * LANDS;
    move(home.headline, [{ opacity: 0 }, { opacity: 1 }], { delay: lands, duration: 60 });
    move(name, [{ opacity: 1 }, { opacity: 0 }], { delay: lands + 60, duration: ms - lands - 60 });
  };

  const part = (ms: number): void => {
    if (parted || over) return;
    lit = pairs;
    show();
    carry(ms); // measured before anything is changed
    parted = performance.now();
    el.dataset.state = 'parting';
    o.parting();
    for (const side of [-1, 1]) {
      const leaf = find(side < 0 ? '.gates__leaf--left' : '.gates__leaf--right')[0]!;
      const a = move(leaf, [{ transform: 'none' }, { transform: `translateX(${side * 102}%)` }], {
        duration: ms,
        easing: HEAVY,
      });
      if (side < 0) continue;
      a.onfinish = () => {
        over = true;
        o.over();
      };
    }
  };

  const frame = (t: number): void => {
    began ||= t;
    if (parted) {
      const ms = performance.now() - parted;
      o.back(backAt(ms));
      if (ms < FORWARD) raf = requestAnimationFrame(frame);
      return;
    }
    raf = requestAnimationFrame(frame);
    o.back(backAt(0));
    const { tempo } = o;
    if (struck) {
      if (t - struck >= tempo.beat) part(tempo.part);
      return;
    }
    const { progress, ready } = o.read();
    const done = ready || t - began >= tempo.wait;
    if (lit < lightsAt(progress, done, pairs) && t - last >= (done ? tempo.light : LIGHT_APART)) {
      last = t;
      lit++;
      show();
    }
    if (done && lit === pairs) {
      struck = t;
      el.dataset.state = 'struck';
    }
  };
  el.dataset.state = 'shut';
  raf = requestAnimationFrame(frame);

  return {
    open: () => part(Math.min(HURRY, o.tempo.part)),
    dispose: () => {
      over = true;
      if (!parted) cancelAnimationFrame(raf); // once they part the camera comes the rest of the way by itself
      running.forEach((a) => a.cancel());
      el.remove();
    },
  };
}
