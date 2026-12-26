import { BufferAttribute, BufferGeometry, Vector3 } from 'three/webgpu';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
/** The sculpture as the scene uses it. Positions are 0..1 inside a cube of `size` metres (human scale) starting at `low`. */
export interface HeraldModel {
  body: BufferGeometry;
  wings: BufferGeometry;
  low: Vector3;
  size: number;
  planet: Vector3;
  triangles: number;
  dispose(): void;
}
interface Header {
  lo: [number, number, number];
  size: number;
  planet: [number, number, number];
  meshes: { count: number; tris: number; v: number; i: number }[];
}

/** Loads the file written by tools/sculpt-herald.mjs. The decoder is WebAssembly, which the live site's policy allows. */
export async function loadHerald(url: string): Promise<HeraldModel> {
  const [r] = await Promise.all([fetch(url), MeshoptDecoder.ready]);
  if (!r.ok) throw new Error(`Herald: ${r.status}`);
  const file = await r.arrayBuffer();
  const n = new DataView(file).getUint32(0, true);
  const head = JSON.parse(new TextDecoder().decode(new Uint8Array(file, 4, n))) as Header;
  let at = 4 + n;
  let triangles = 0;
  const [body, wings] = head.meshes.map((m) => {
    const v = new Uint8Array(m.count * 12);
    const i = new Uint8Array(m.tris * 12);
    MeshoptDecoder.decodeVertexBuffer(v, m.count, 12, new Uint8Array(file, at, m.v));
    at += m.v;
    MeshoptDecoder.decodeIndexBuffer(i, m.tris * 3, 4, new Uint8Array(file, at, m.i));
    at += m.i;
    triangles += m.tris;
    const g = new BufferGeometry();
    const short = new Uint16Array(v.buffer);
    const P = new Uint16Array(m.count * 4);
    const info = new Uint8Array(m.count * 4);
    const N = new Int8Array(m.count * 4);
    // graphics cards read attributes in fours, so the packed 12 bytes are spread out here
    for (let k = 0; k < m.count; k++) {
      P[k * 4] = short[k * 6]!;
      P[k * 4 + 1] = short[k * 6 + 1]!;
      P[k * 4 + 2] = short[k * 6 + 2]!;
      info[k * 4] = v[k * 12 + 6]!;
      info[k * 4 + 1] = v[k * 12 + 7]! & 15;
      info[k * 4 + 2] = (v[k * 12 + 7]! >> 4) * 17;
      info[k * 4 + 3] = v[k * 12 + 11]!;
      for (let j = 0; j < 3; j++) N[k * 4 + j] = (v[k * 12 + 8 + j]! << 24) >> 24;
    }
    g.setAttribute('position', new BufferAttribute(P, 4, true));
    g.setAttribute('normal', new BufferAttribute(N, 4, true));
    g.setAttribute('aInfo', new BufferAttribute(info, 4));
    g.setIndex(new BufferAttribute(new Uint32Array(i.buffer), 1));
    return g;
  }) as [BufferGeometry, BufferGeometry];
  return {
    body,
    wings,
    low: new Vector3(...head.lo),
    size: head.size,
    planet: new Vector3(...head.planet),
    triangles,
    dispose: () => {
      body.dispose();
      wings.dispose();
    },
  };
}
