// In the page, served by the dev server: draws the clips of core/city/film/clips.ts and encodes each in every size at once.
import { newTick } from '../../src/core/city/halcyon/engine/compile.ts';
import { TIERS } from '../../src/core/city/halcyon/engine/quality.ts';
import { FLIGHT, holdRange, isRoll, STANDS } from '../../src/core/city/halcyon/camera/holds.ts';
import { sceneContent } from '../../src/core/city/halcyon/port/content.ts';
import { spotOf } from '../../src/core/city/halcyon/engine/spots.ts';
import { build } from '../../src/core/city/halcyon/scene.ts';
import { CONTENT } from '../../src/core/city/readContent.ts';
import {
  CLIPS,
  folder,
  lasts,
  LOOP,
  MELT,
  RUNGS,
  SHOTS,
  TAKE,
} from '../../src/core/city/film/clips.ts';
import { encoder } from './encoding.mjs';
import { reader } from './nv12.mjs';

const FPS = 60;
/** Frames in which the end of a loop melts into its beginning. */
const SEAM = 36;
/** Frames nobody sees before each shot: blur, light and traffic settle. */
const SETTLE = 75;
/** The camera breathes at a stand, once round in a loop, so that it has no beginning: degrees sideways and up. */
const SWAY = [0.22, 0.09];

let s;
let canvas;

export async function open({ mood, tier }) {
  for (const e of document.body.children) e.style.display = 'none';
  canvas = document.createElement('canvas');
  canvas.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;z-index:99999';
  document.body.append(canvas);
  // the tier's own city, but with every pixel of the picture drawn
  Object.assign(TIERS[tier], { pixels: 99, scale: 1 });
  const options = { tier, auto: false, mood, content: sceneContent(CONTENT), base: '/halcyon/' };
  const trial = { blunt: true, bundles: tier === 'phone' };
  s = await build(canvas, { ...options, trial }, {});
  s.freeze(true);
  await s.world.sharpen(); // the finer surfaces, where the tier has them
  if (!s.world.r.backend.device) throw new Error('recording needs WebGPU');
  // the arc of projects stands still: the page's plate cannot follow a picture
  const { deck } = s.world.marksOf;
  Object.defineProperty(deck, 'watched', { get: () => false, set: () => {} });
}

/** One picture: the page at `T`, and the camera `sway` of the way round its breath. */
function draw(T, sway) {
  const { r, cam } = s.world;
  s.bench.place = (time, dt) => {
    s.line.at(T, s.pose);
    s.lead.update(T, time, dt);
    s.rig.apply(cam, s.pose, 0, dt);
    const a = sway * Math.PI * 2;
    cam.rotateY((Math.sin(a) * SWAY[0] * Math.PI) / 180);
    cam.rotateX((Math.sin(a * 2) * SWAY[1] * Math.PI) / 180);
    cam.updateMatrixWorld();
    s.world.word = 0;
  };
  s.scroll.T = T;
  newTick(r);
  s.frame(1 / FPS);
}

/** The shots of a clip: how many frames, and where the page stands in each (also before the first, for settling). */
function shotsOf(clip) {
  const [kind, n] = clip.split('-');
  const k = Number(n);
  const frames = Math.round(lasts(clip) * FPS);
  if (kind === 'stand') {
    const { rest } = STANDS[k];
    return [{ frames: frames + SEAM, at: () => rest, sway: (i) => i / FPS / LOOP }];
  }
  const [a, b] = [STANDS[k].to, STANDS[k + 1].from];
  if (isRoll(k)) {
    const [from, to] = kind === 'back' ? [b, a] : [a, b];
    const at = (i) => from + (to - from) * Math.min(1, Math.max(0, i / (frames - 1)));
    return [{ frames, at, sway: () => 0 }];
  }
  const i = STANDS[k].section;
  const start = holdRange(i)[1];
  const whole = s.line.flights[i].duration;
  return SHOTS[i].map((shot) => {
    const n = Math.round(shot.lasts * FPS);
    const sec = (f) => shot.from + ((shot.to - shot.from) * f) / (n - 1);
    const at = (f) => start + (Math.min(whole, Math.max(0, sec(f))) / whole) * FLIGHT[i];
    return { frames: n, at, sway: () => 0 };
  });
}

/** `a` turning into `b`: 0 is a, 1 is b. */
function melt(a, b, u) {
  const k = Math.round(u * 256);
  const out = new Uint8Array(a.length);
  for (let i = 0; i < a.length; i++) out[i] = (a[i] * (256 - k) + b[i] * k + 128) >> 8;
  return out;
}

/** Draws one clip and hands its pictures (one list of bytes for each size) to `use`, in order. */
async function play(clip, take, use) {
  const shots = shotsOf(clip);
  const over = Math.round(MELT * FPS);
  let tail = [];
  for (const [n, shot] of shots.entries()) {
    for (let i = -SETTLE; i < 0; i++) {
      draw(shot.at(i), shot.sway(i));
      if (i % 4 === 0) await s.world.r.backend.device.queue.onSubmittedWorkDone();
    }
    const loop = clip.startsWith('stand');
    const keep = n < shots.length - 1 ? over : 0;
    const head = [];
    const before = tail;
    tail = [];
    for (let i = 0; i < shot.frames; i++) {
      draw(shot.at(i), shot.sway(i));
      let p = await take();
      if (loop && i < SEAM) {
        head.push(p);
        continue;
      }
      const m = i - (shot.frames - SEAM);
      if (loop && m >= 0) p = p.map((x, q) => melt(x, head[m][q], (m + 1) / (SEAM + 1)));
      if (i < before.length) {
        const u = (i + 1) / (before.length + 1);
        p = before[i].map((x, q) => melt(x, p[q], u));
      }
      if (i >= shot.frames - keep) tail.push(p);
      else await use(p);
    }
  }
}

/** Makes the clips of one time of day. `only`: some of them. */
export async function record({ mood, cut, only }) {
  const rungs = RUNGS.filter((r) => r.cut === cut);
  const sizes = [...new Map(rungs.map((r) => [r.w, { w: r.w, h: r.h }])).values()];
  const take = reader(s.world.r.backend.device, canvas, sizes);
  for (const clip of CLIPS) {
    if (only && !only.includes(clip)) continue;
    const begun = performance.now();
    const outs = [];
    for (const r of rungs) {
      const name = `${TAKE}/${folder(mood, r)}/${clip}`;
      await window.openFile(name, { w: r.w, h: r.h, codec: r.codec });
      const codec = /codecs="(.+)"/.exec(r.type)[1];
      const enc = await encoder({
        ...{ name, codec, width: r.w, height: r.h, fps: FPS, bitrate: r.mbps * 1e6 },
        // a key frame looks a little different from its neighbours: a loop, which is never sought in, has one only
        gop: clip.startsWith('stand') ? LOOP * FPS : FPS / 4,
      });
      outs.push({ name, enc, size: sizes.findIndex((x) => x.w === r.w) });
    }
    let n = 0;
    await play(clip, take, async (p) => {
      await Promise.all(outs.map((o) => o.enc.add(p[o.size], n)));
      n++;
    });
    const want = Math.round(lasts(clip) * FPS);
    if (n !== want) throw new Error(`${clip} has ${n} pictures, not ${want}`);
    const mb = [];
    for (const o of outs) {
      await o.enc.end();
      mb.push(((await window.closeFile(o.name)) / 1e6).toFixed(1));
    }
    const k = Number(clip.split('-')[1]);
    const spot = clip.startsWith('stand') && spotOf(STANDS[k].section, s.world.cam, 1, 1);
    const took = ((performance.now() - begun) / 1000).toFixed(0);
    await window.say(
      `${clip}: ${n} pictures in ${took} s, MB ${mb.join(' ')}${spot ? ` ${JSON.stringify(spot)}` : ''}`,
    );
  }
}
