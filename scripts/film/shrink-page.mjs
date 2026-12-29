// In the page: decodes a 4K recording, makes each picture smaller and encodes it again.
import { encoder } from './encoding.mjs';

const BATCH = 60;

/** `k` by `k` pixels to one, by their average. `ch`: values for each pixel (1 for brightness, 2 for colour). */
function average(from, { offset, stride }, w, h, k, ch, to, at) {
  const n = k * k;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      for (let c = 0; c < ch; c++) {
        let sum = n >> 1;
        for (let j = 0; j < k; j++) {
          let i = offset + (y * k + j) * stride + x * k * ch + c;
          for (let m = 0; m < k; m++, i += ch) sum += from[i];
        }
        to[at + (y * w + x) * ch + c] = (sum / n) | 0;
      }
}

/** The recording's pictures in order. The decoder is fed only a few frames ahead: a 4K picture is 12 MB. */
async function pictures({ width, height, fps, sizes, keys, description }, use) {
  const isKey = new Set(keys);
  const ready = [];
  let bad = null;
  let wake = () => {};
  const failed = (e) => {
    bad = e;
    wake();
  };
  const dec = new VideoDecoder({
    error: failed,
    output: (f) => {
      ready.push(f);
      wake();
    },
  });
  dec.configure({
    ...{ codec: 'avc1.640034', codedWidth: width, codedHeight: height, optimizeForLatency: true },
    description: Uint8Array.from(atob(description), (c) => c.charCodeAt(0)),
    hardwareAcceleration: 'prefer-hardware',
  });
  const feed = async () => {
    for (let from = 0; from < sizes.length; from += BATCH) {
      const to = Math.min(sizes.length, from + BATCH);
      const answer = await fetch(`/frames?from=${from}&to=${to}`);
      const data = new Uint8Array(await answer.arrayBuffer());
      let p = 0;
      for (let i = from; i < to; i++) {
        while (dec.decodeQueueSize + ready.length > 6) await new Promise((r) => setTimeout(r, 1));
        const type = isKey.has(i) ? 'key' : 'delta';
        const timestamp = Math.round((i * 1e6) / fps);
        dec.decode(
          new EncodedVideoChunk({ type, timestamp, data: data.subarray(p, p + sizes[i]) }),
        );
        p += sizes[i];
      }
    }
    await dec.flush();
  };
  feed().catch(failed);
  for (let i = 0; i < sizes.length; i++) {
    while (!ready.length) {
      if (bad) throw bad;
      await new Promise((r) => {
        wake = r;
        setTimeout(r, 20);
      });
    }
    const f = ready.shift();
    if (f.format !== 'NV12') throw new Error(`the decoder gives ${f.format}, not NV12`);
    const data = new Uint8Array(f.allocationSize());
    const planes = await f.copyTo(data);
    f.close();
    await use(data, planes, i);
  }
  dec.close();
}

export async function shrink(recording, to) {
  const { width: w, height: h } = to;
  const k = recording.width / w;
  const enc = await encoder({ ...to, fps: recording.fps });
  await pictures(recording, async (data, [light, colour], i) => {
    const small = new Uint8Array(w * h * 1.5);
    average(data, light, w, h, k, 1, small, 0);
    average(data, colour, w / 2, h / 2, k, 2, small, w * h);
    await enc.add(small, i);
  });
  await enc.end();
}
