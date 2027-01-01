// In the page, served by the dev server: builds the city of a tier, moves it through the film and encodes each picture.
import { newTick } from '../../src/core/city/halcyon/engine/compile.ts';
import { TIERS } from '../../src/core/city/halcyon/engine/quality.ts';
import { STANDS } from '../../src/core/city/halcyon/camera/holds.ts';
import { sceneContent } from '../../src/core/city/halcyon/port/content.ts';
import { spotOf } from '../../src/core/city/halcyon/engine/spots.ts';
import { build } from '../../src/core/city/halcyon/scene.ts';
import { CONTENT } from '../../src/core/city/readContent.ts';
import { FLIGHTS, LENGTH, RESTS, restRange, scrollAt } from '../../src/core/city/film/timing.ts';
import { encoder } from './encoding.mjs';
import { reader } from './nv12.mjs';

async function city(mood, tier, width, height) {
  for (const e of document.body.children) e.style.display = 'none';
  const canvas = document.createElement('canvas');
  canvas.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;z-index:99999';
  document.body.append(canvas);
  // the tier's own city, but with every pixel of the picture drawn
  TIERS[tier].pixels = 99;
  TIERS[tier].scale = 1;
  const content = sceneContent(CONTENT);
  const options = { tier, auto: false, mood, content, base: '/halcyon/' };
  const s = await build(
    canvas,
    { ...options, trial: { blunt: true, bundles: tier === 'phone' } },
    {},
  );
  s.freeze(true);
  await s.world.sharpen(); // the finer surfaces, where the tier has them
  const { r: renderer, cam } = s.world;
  if (!renderer.backend.device) throw new Error('recording needs WebGPU');
  if (canvas.width !== width || canvas.height !== height)
    throw new Error(`the canvas is ${canvas.width} by ${canvas.height}`);
  s.line.flights.forEach((f, i) => {
    if (Math.abs(f.duration - FLIGHTS[i]) > 0.01)
      throw new Error(`flight ${i} takes ${f.duration} s: change FLIGHTS in film/timing.ts first`);
  });
  s.bench.place = (time, dt) => {
    const T = s.scroll.T;
    s.line.at(T, s.pose);
    s.lead.update(T, time, dt);
    s.rig.apply(cam, s.pose, time, dt);
    cam.updateMatrixWorld();
    s.world.word = 0;
  };
  return {
    canvas,
    /** SPOTS in film/timing.ts: where a stop's thing stands, as shares of the picture. */
    spot: (i) => spotOf(i, cam, 1, 1),
    device: renderer.backend.device,
    draw(sec, dt) {
      const T = scrollAt(Math.max(0, sec));
      // from Contact back to the roles the film leaps: what the camera was doing there ends with it
      if (Math.abs(T - s.scroll.T) > LEAP) s.rig.cut(s.line.locate(T).section);
      s.scroll.T = T; // s.frame turns the thread of roles by it, with the same roleAt as the page
      newTick(renderer);
      s.frame(dt);
    },
  };
}

/** Screens of the scroll between two pictures that only a cut can cross. */
const LEAP = 1;

/** Seconds `from` to `to` of the film (all of it, without them). */
export async function record({ mood, tier, width, height, fps, bitrate, from = 0, to = LENGTH }) {
  const c = await city(mood, tier, width, height);
  const enc = await encoder({
    ...{ codec: 'avc1.640034', width, height, fps, bitrate, gop: fps * 2 },
  });
  const picture = reader(c.device, c.canvas);
  // two seconds nobody sees: blur, drift and traffic settle first
  const settle = async (sec, still) => {
    for (let i = fps * 2; i > 0; i--) {
      c.draw(still ? sec : sec - i / fps, 1 / fps);
      if (i % 4 === 0) await c.device.queue.onSubmittedWorkDone();
    }
  };
  await settle(from, false);
  let stop = -1;
  const first = Math.round(from * fps);
  const end = Math.round(Math.min(to, LENGTH) * fps);
  for (let n = first; n < end; n++) {
    if (n > first && Math.abs(scrollAt(n / fps) - scrollAt((n - 1) / fps)) > LEAP)
      await settle(n / fps, true);
    c.draw(n / fps, 1 / fps);
    const rest = RESTS.findIndex(
      (s, i) => n / fps >= restRange(i)[0] + s / 2 && n / fps < restRange(i)[1],
    );
    if (rest > stop)
      await window.say(`stop ${rest}: ${JSON.stringify(c.spot(STANDS[(stop = rest)].section))}`);
    await picture((nv12) => enc.add(nv12, n - first));
    if ((n - first) % 600 === 0) await window.say(`frame ${n - first} of ${end - first}`);
  }
  await enc.end();
}
