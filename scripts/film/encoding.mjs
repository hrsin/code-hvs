// In the page: pictures into encoded frames, handed to the script outside (`window.sink`) a few at a time. `name`: the file they belong to.
const COLOURS = { primaries: 'bt709', transfer: 'bt709', matrix: 'bt709', fullRange: false };

export function base64(bytes) {
  let s = '';
  for (let i = 0; i < bytes.length; i += 32768)
    s += String.fromCharCode(...bytes.subarray(i, i + 32768));
  return btoa(s);
}

/** `codec`: as WebCodecs names it. `gop`: frames from one key frame to the next. */
export async function encoder({ name, codec, width, height, fps, bitrate, gop }) {
  const config = {
    ...{ codec, width, height, framerate: fps, bitrate },
    ...{ latencyMode: 'quality', bitrateMode: 'variable', hardwareAcceleration: 'prefer-hardware' },
    ...(codec.startsWith('avc') ? { avc: { format: 'avc' } } : { hevc: { format: 'hevc' } }),
  };
  const can = () => VideoEncoder.isConfigSupported(config).catch(() => null);
  if (!(await can())?.supported) {
    // Edge refuses 4K at 60 a second on some computers. Nothing here runs live: half of both leaves each picture its bits.
    config.framerate = fps / 2;
    config.bitrate = bitrate / 2;
  }
  if (!(await can())?.supported)
    throw new Error(`this computer cannot encode ${codec} at ${width} by ${height}`);
  let out = [];
  let bad = null;
  let last = -1;
  const enc = new VideoEncoder({
    error: (e) => (bad = e),
    output: (chunk, meta) => {
      // Mp4 has no place for frames that are shown in another order than they are stored
      if (chunk.timestamp <= last) bad = new Error('the encoder reordered the frames');
      last = chunk.timestamp;
      const bytes = new Uint8Array(chunk.byteLength);
      chunk.copyTo(bytes);
      const d = meta?.decoderConfig?.description; // none for HEVC: see hevc.ts
      out.push({
        data: base64(bytes),
        key: chunk.type === 'key',
        description: d ? base64(new Uint8Array(d.buffer ?? d)) : null,
      });
    },
  });
  enc.configure(config);
  const send = async () => {
    const list = out;
    out = [];
    await window.sink(name, list);
  };
  return {
    /** Frame `i`, in NV12. */
    async add(nv12, i) {
      const f = new VideoFrame(nv12, {
        ...{ format: 'NV12', codedWidth: width, codedHeight: height, colorSpace: COLOURS },
        ...{ timestamp: Math.round((i * 1e6) / fps), duration: Math.round(1e6 / fps) },
      });
      enc.encode(f, { keyFrame: i % gop === 0 });
      f.close();
      while (enc.encodeQueueSize > 3 && !bad) await new Promise((r) => setTimeout(r, 1));
      if (bad) throw bad;
      if (out.length >= 20) await send();
    },
    async end() {
      await enc.flush();
      if (bad) throw bad;
      await send();
      enc.close();
    },
  };
}
