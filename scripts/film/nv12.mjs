// In the page: the city's canvas as NV12 (what video encoders take), worked out on the graphics card.
// BT.709 in the video range, so the film has the colours of the live city.
const shader = (w, h) => `
  @group(0) @binding(0) var t: texture_2d<f32>;
  @group(0) @binding(1) var<storage, read_write> o: array<u32>;
  fn px(x: u32, y: u32) -> vec3f { return textureLoad(t, vec2u(x, y), 0).rgb; }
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

/** `use` gets the picture's bytes, which are gone once it returns. */
export function reader(device, canvas) {
  const { width: w, height: h } = canvas;
  const size = w * h * 1.5;
  const T = GPUTextureUsage;
  const B = GPUBufferUsage;
  const picture = device.createTexture({
    ...{ size: [w, h], format: 'rgba8unorm' },
    usage: T.COPY_DST | T.RENDER_ATTACHMENT | T.TEXTURE_BINDING,
  });
  const store = device.createBuffer({ size, usage: B.STORAGE | B.COPY_SRC });
  const read = device.createBuffer({ size, usage: B.MAP_READ | B.COPY_DST });
  const module = device.createShaderModule({ code: shader(w, h) });
  const pipeline = device.createComputePipeline({
    ...{ layout: 'auto', compute: { entryPoint: 'main', module } },
  });
  const bind = device.createBindGroup({
    layout: pipeline.getBindGroupLayout(0),
    entries: [
      { binding: 0, resource: picture.createView() },
      { binding: 1, resource: { buffer: store } },
    ],
  });
  return async (use) => {
    device.queue.copyExternalImageToTexture({ source: canvas }, { texture: picture }, [w, h]);
    const commands = device.createCommandEncoder();
    const pass = commands.beginComputePass();
    pass.setPipeline(pipeline);
    pass.setBindGroup(0, bind);
    pass.dispatchWorkgroups(Math.ceil(w / 32), Math.ceil(h / 16));
    pass.end();
    commands.copyBufferToBuffer(store, 0, read, 0, size);
    device.queue.submit([commands.finish()]);
    await read.mapAsync(GPUMapMode.READ);
    await use(read.getMappedRange());
    read.unmap();
  };
}
