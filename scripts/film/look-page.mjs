// In the page, served by the dev server: the city alone, seen from wherever look.ts asks.
import { sceneContent } from '../../src/core/city/halcyon/port/content.ts';
import { TIERS } from '../../src/core/city/halcyon/engine/quality.ts';
import { build } from '../../src/core/city/halcyon/scene.ts';
import { CONTENT } from '../../src/core/city/readContent.ts';

let s;
let canvas;

/** `fine`: with every pixel of the picture drawn, whatever the tier. */
export async function open({ mood, tier, far, fine }) {
  if (fine) Object.assign(TIERS[tier], { pixels: 99, scale: 1 });
  for (const e of document.body.children) e.style.display = 'none';
  canvas = document.createElement('canvas');
  canvas.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;z-index:99999';
  document.body.append(canvas);
  const content = sceneContent(CONTENT);
  s = await build(
    canvas,
    { tier, auto: false, mood, content, base: '/halcyon/', trial: { bundles: true } },
    {},
  );
  s.freeze(true);
  await s.world.sharpen();
  // what only free flight shows (beyond.ts)
  if (far) {
    let there = false;
    const load = s.play.beyond.load(new AbortController().signal).finally(() => (there = true));
    // it waits for pictures to be drawn in between
    while (!there) {
      s.frame(1 / 60);
      await new Promise(requestAnimationFrame);
    }
    await load;
  }
}

/** Puts the camera there, lets light and blur settle, and says what the picture costs. */
export async function look({ T, from, to, fov }) {
  const { cam } = s.world;
  s.bench.at = T ?? null;
  s.bench.place = from
    ? () => {
        cam.position.set(...from);
        cam.fov = fov;
        cam.filmOffset = 0;
        cam.lookAt(...to);
        cam.updateProjectionMatrix();
        cam.updateMatrixWorld();
      }
    : null;
  let last = performance.now();
  const times = [];
  const { info } = s.world.r;
  const before = info.render.calls;
  for (let i = 0; i < 90; i++) {
    s.frame(1 / 60);
    await new Promise(requestAnimationFrame);
    const now = performance.now();
    if (i > 30) times.push(now - last);
    last = now;
  }
  times.sort((a, b) => a - b);
  const passes = ((info.render.calls - before) / 90).toFixed(0);
  return `${times[times.length >> 1].toFixed(1)} ms a frame (60 a second is the most), ${passes} render passes`;
}

export function close() {
  s.handle.dispose();
  canvas.remove();
}
