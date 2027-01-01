// In the page, served by the dev server: the city alone, seen from wherever look.ts asks.
import { sceneContent } from '../../src/core/city/halcyon/port/content.ts';
import { build } from '../../src/core/city/halcyon/scene.ts';
import { CONTENT } from '../../src/core/city/readContent.ts';

let s;
let canvas;

export async function open({ mood, tier, far }) {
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
  if (far) await s.play.beyond.load(new AbortController().signal);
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
  for (let i = 0; i < 90; i++) {
    s.frame(1 / 60);
    await new Promise(requestAnimationFrame);
    const now = performance.now();
    if (i > 30) times.push(now - last);
    last = now;
  }
  const { calls, triangles } = s.world.r.info.render;
  times.sort((a, b) => a - b);
  return `${times[times.length >> 1].toFixed(1)} ms a frame, ${calls} calls, ${(triangles / 1e6).toFixed(2)} M triangles`;
}

export function close() {
  s.dispose();
  canvas.remove();
}
