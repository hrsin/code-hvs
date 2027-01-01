// In the page: the city's canvas as NV12 (what video encoders take), in several sizes at once, worked out on the graphics card.
// BT.709 in the video range, so the film has the colours of the live city.
// `n` by `n` looks to a pixel: for a half or a third of the size that is the exact average.
const shader = (w, h, n) => `
  @group(0) @binding(0) var t: texture_2d<f32>;
  @group(0) @binding(1) var<storage, read_write> o: array<u32>;
  @group(0) @binding(2) var look: sampler;
  fn px(x: u32, y: u32) -> vec3f {
    var sum = vec3f(0);
    for (var j = 0u; j < ${n}u; j++) { for (var i = 0u; i < ${n}u; i++) {
      let at = vec2f(f32(x) + (f32(i) + 0.5) / ${n}.0, f32(y) + (f32(j) + 0.5) / ${n}.0) / vec2f(${w}.0, ${h}.0);
      sum += textureSampleLevel(t, look, at, 0.0).rgb;
    } }
    return sum / ${n * n}.0;
  }
  fn luma(c: vec3f) -> f32 { return dot(c, vec3f(0.2126, 0.7152, 0.0722)); }
  fn b(v: f32) -> u32 { return u32(clamp(round(v), 0.0, 255.0)); }
  @compute @workgroup_size(8, 8) fn main(@builtin(global_invocation_id) g: vec3u) {
    let x = g.x * 4u; let y = g.y * 2u;
    if (x >= ${w}u || y >= ${h}u) { return; }
    var row = array<u32, 2>(0u, 0u); var uv = 0u;
    for (var k = 0u; k < 2u; k++) {
      var sum = vec3f(0);
      for (var j = 0u; j < 2u; j++) { for (var i = 0u; i < 2u; i++) {
        let c = px(x + k * 2u + i, y + j); sum += c * 0.25;
        row[j] |= b(16.0 + 219.0 * luma(c)) << ((k * 2u + i) * 8u);
      } }
      let l = luma(sum);
      uv |= (b(128.0 + 224.0 * (sum.b - l) / 1.8556) | (b(128.0 + 224.0 * (sum.r - l) / 1.5748) << 8u)) << (k * 16u);
    }
    let w = ${w / 4}u;
    o[y * w + g.x] = row[0]; o[(y + 1u) * w + g.x] = row[1];
    o[${h}u * w + g.y * w + g.x] = uv;
  }`;

/** Gives a function that takes the canvas as it stands and answers with its bytes in each of `sizes`. */
export function reader(device, canvas, sizes) {
  const { width, height } = canvas;
  const T = GPUTextureUsage;
  const B = GPUBufferUsage;
  const picture = device.createTexture({
    ...{ size: [width, height], format: 'rgba8unorm' },
    usage: T.COPY_DST | T.RENDER_ATTACHMENT | T.TEXTURE_BINDING,
  });
  const look = device.createSampler({ magFilter: 'linear', minFilter: 'linear' });
  const outs = sizes.map(({ w, h }) => {
    const size = w * h * 1.5;
    const store = device.createBuffer({ size, usage: B.STORAGE | B.COPY_SRC });
    const read = device.createBuffer({ size, usage: B.MAP_READ | B.COPY_DST });
    const code = shader(w, h, Math.ceil(width / w));
    const module = device.createShaderModule({ code });
    const pipeline = device.createComputePipeline({
      ...{ layout: 'auto', compute: { entryPoint: 'main', module } },
    });
    const bind = device.createBindGroup({
      layout: pipeline.getBindGroupLayout(0),
      entries: [
        { binding: 0, resource: picture.createView() },
        { binding: 1, resource: { buffer: store } },
        { binding: 2, resource: look },
      ],
    });
    return { w, h, size, store, read, pipeline, bind };
  });
  return async () => {
    device.queue.copyExternalImageToTexture({ source: canvas }, { texture: picture }, [
      width,
      height,
    ]);
    const commands = device.createCommandEncoder();
    for (const o of outs) {
      const pass = commands.beginComputePass();
      pass.setPipeline(o.pipeline);
      pass.setBindGroup(0, o.bind);
      pass.dispatchWorkgroups(Math.ceil(o.w / 32), Math.ceil(o.h / 16));
      pass.end();
      commands.copyBufferToBuffer(o.store, 0, o.read, 0, o.size);
    }
    device.queue.submit([commands.finish()]);
    return Promise.all(
      outs.map(async ({ read }) => {
        await read.mapAsync(GPUMapMode.READ);
        const bytes = new Uint8Array(read.getMappedRange()).slice();
        read.unmap();
        return bytes;
      }),
    );
  };
}
