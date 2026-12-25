// The 3D map: extruded regions, one light, and a camera that flies from the country to the city.
// `progress` runs 0 → 1 → 2 (country → state → city); everything on screen is a function of it.
import * as THREE from 'three';
import data from './data/map.json';

/** Map units are degrees of latitude, with the origin at home: +x is east, -z is north. */
const KM_PER_UNIT = 111.2;
const SQUASH = Math.cos((data.home[1] * Math.PI) / 180);
const toMap = (lon: number, lat: number) =>
  new THREE.Vector3((lon - data.home[0]) * SQUASH, 0, data.home[1] - lat);

/** The site's colours, read from the CSS by HomeMap. `far` is the rest of the country once the state is in focus. */
export type MapColors = Record<
  'land' | 'far' | 'state' | 'home' | 'homeEdge' | 'border',
  THREE.Color
>;

/** Where the camera rests at each stage. `span` is the width and height that must stay in view. */
const VIEWS = [
  { at: toMap(82.2, 21.6), span: [29, 30], pitch: 52, yaw: -10 },
  { at: toMap(76.6, 18.9), span: [9.2, 7.4], pitch: 44, yaw: -20 },
  { at: toMap(72.915, 19.085), span: [0.42, 0.4], pitch: 46, yaw: 26 },
];
const LAST = VIEWS.length - 1;
const FOV = 28;

/** At the state stage the whole state is one flat block, and the two cities stand on top of it. */
const PLATEAU = 0.035;
const LIFT = 0.045;

/** Block height at each stage, relative to the width of the view. `near` runs 0 → 1 towards home. */
type Heights = (near: number) => [number, number, number];
const HEIGHTS: Record<Layer, Heights> = {
  states: () => [0.02, 0.008, 0.006],
  districts: () => [0.02, PLATEAU, 0.008],
  // A hair above the districts at first: Navi Mumbai lies on top of one and must not flicker.
  wards: (near) => [0.0207, PLATEAU + LIFT, 0.04 + 0.03 * near],
  navi: () => [0.0207, PLATEAU + LIFT, 0.055],
};

type Layer = 'states' | 'districts' | 'wards' | 'navi';
interface Region {
  layer: Layer;
  mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
  border: THREE.LineSegments<THREE.BufferGeometry, THREE.LineBasicMaterial>;
  heights: [number, number, number];
  colors: [THREE.Color, THREE.Color, THREE.Color];
  /** 0 = moves first, 1 = moves last */
  order: number;
}

export interface Frame {
  /** Screen position of each pin, on top of the block it stands on, in CSS pixels. */
  pins: { x: number; y: number }[];
  /** Pixels per kilometre at the point the camera looks at. */
  pxPerKm: number;
}

const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smooth = (x: number) => x * x * (3 - 2 * x);
const mix = THREE.MathUtils.lerp;
/** Even steps in scale rather than in size, so a 100× zoom feels steady. */
const mixLog = (a: number, b: number, t: number) => a * Math.pow(b / a, t);

function decode(ring: number[]): THREE.Vector2[] {
  const points: THREE.Vector2[] = [];
  let x = 0;
  let y = 0;
  for (let i = 0; i < ring.length; i += 2) {
    x += ring[i];
    y += ring[i + 1];
    points.push(new THREE.Vector2((x / 1e5) * SQUASH, y / 1e5));
  }
  return points;
}

function contains(ring: THREE.Vector2[], x: number, y: number) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[i];
    const b = ring[j];
    if (a.y > y !== b.y > y && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}

/** A region as a block of height 1 (the mesh scales it) and the outline of its top face. */
function buildGeometry(polys: number[][][]) {
  const outline: number[] = [];
  const shapes = polys.map((rings) => {
    const [outer, ...holes] = rings.map(decode);
    for (const ring of [outer, ...holes]) {
      ring.forEach((p, i) => {
        const q = ring[(i + 1) % ring.length];
        outline.push(p.x, 1, -p.y, q.x, 1, -q.y);
      });
    }
    const shape = new THREE.Shape(outer);
    shape.holes.push(...holes.map((h) => new THREE.Path(h)));
    return shape;
  });
  const block = new THREE.ExtrudeGeometry(shapes, {
    depth: 1,
    bevelEnabled: false,
    curveSegments: 1,
  });
  block.rotateX(-Math.PI / 2);
  block.computeBoundingBox();
  const border = new THREE.BufferGeometry();
  border.setAttribute('position', new THREE.Float32BufferAttribute(outline, 3));
  return { block, border, center: block.boundingBox!.getCenter(new THREE.Vector3()).setY(0) };
}

/**
 * Draws the land in grain, like the helix: round grains over a quieter ground of the same colour.
 * The grains keep their size on screen: as the camera closes in, each grid of them fades into one twice as fine.
 */
function grainy(day: boolean): THREE.MeshStandardMaterial {
  const material = new THREE.MeshStandardMaterial({ roughness: 0.85 });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vLand;\nvarying vec3 vFace;')
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvLand = (modelMatrix * vec4(position, 1.0)).xyz;\nvFace = abs(normal);',
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
varying vec3 vLand;
varying vec3 vFace;
float chance(vec2 c) { vec3 p = fract(vec3(c.xyx) * 0.1031); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
// x: inside a grain, y: how bright that grain is
vec2 grains(vec2 at, float size, float blur) {
  vec2 cell = floor(at / size);
  vec2 near = (fract(at / size) - 0.5) - (vec2(chance(cell), chance(cell + 17.0)) - 0.5) * 0.3;
  float seed = chance(cell + 41.0);
  float r = 0.24 + 0.16 * seed;
  return vec2(1.0 - smoothstep(r - blur, r + blur, length(near)), seed);
}`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
{
  vec2 at = vFace.y > 0.5 ? vLand.xz : vec2(vFace.x > vFace.z ? vLand.z : vLand.x, vLand.y);
  float pixel = max(length(dFdx(vLand)), length(dFdy(vLand)));
  float level = log2(pixel * ${(4.5 * Math.min(devicePixelRatio || 1, 2)).toFixed(1)});
  float size = exp2(floor(level));
  float blur = clamp(0.7 * pixel / size, 0.02, 0.3);
  vec2 g = mix(grains(at, size, blur), grains(at, size * 2.0, blur * 0.5), smoothstep(0.35, 0.65, fract(level)));
  vec3 own = diffuseColor.rgb;
  vec3 ground = ${day ? 'mix(own, vec3(1.0), 0.22)' : 'own * 0.34'};
  vec3 grain = ${day ? 'own * (1.0 - 0.35 * g.y * g.y)' : 'mix(own, vec3(1.0), 0.14 * smoothstep(0.93, 1.0, g.y)) * (0.8 + 0.35 * g.y)'};
  diffuseColor.rgb = mix(ground, grain, g.x);
}`,
      );
  };
  return material;
}

export class MapScene {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 100);
  private sun = new THREE.DirectionalLight('#ffffff', 2.6);
  private regions: Region[] = [];
  private colors: MapColors;
  private pins: { at: THREE.Vector3; region?: Region }[] = [];
  private width = 1;
  private height = 1;
  /** The part of the canvas that cards leave free, as shares of its size. */
  private free = { x: 0, y: 0, w: 1, h: 1 };

  constructor(
    canvas: HTMLCanvasElement,
    pins: { lon: number; lat: number }[],
    colors: MapColors,
    day: boolean,
  ) {
    this.colors = colors;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;

    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.scene.add(
      this.sun,
      this.sun.target,
      new THREE.HemisphereLight('#ffffff', day ? '#b9c6d2' : '#3a3a5c', day ? 2 : 1.4),
    );

    // The sea only catches shadows; its colour is the page background behind the canvas.
    const sea = new THREE.Mesh(
      new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2),
      new THREE.ShadowMaterial({ color: day ? '#4a6076' : '#000000', opacity: day ? 0.28 : 0.5 }),
    );
    sea.receiveShadow = true;
    this.scene.add(sea);

    for (const layer of ['states', 'districts', 'wards', 'navi'] as const)
      this.addLayer(layer, day);

    this.pins = pins.map(({ lon, lat }) => {
      const at = toMap(lon, lat);
      const cities = [...data.wards, ...data.navi];
      const under = cities.findIndex((c) =>
        c.polys.some((rings) => contains(decode(rings[0]), at.x, -at.z)),
      );
      return {
        at,
        region: this.regions.filter((r) => r.layer === 'wards' || r.layer === 'navi')[under],
      };
    });
  }

  private addLayer(layer: Layer, day: boolean) {
    const { land, far, state, home, homeEdge } = this.colors;
    const built = data[layer].map((region) => buildGeometry(region.polys));
    const reach = Math.max(...built.map((b) => b.center.length()));
    for (const { block, border, center } of built) {
      const order = layer === 'navi' ? 0.5 : center.length() / reach;
      const near = 1 - order;
      const mesh = new THREE.Mesh(block, grainy(day));
      mesh.castShadow = mesh.receiveShadow = true;
      const lines = new THREE.LineSegments(
        border,
        new THREE.LineBasicMaterial({ color: this.colors.border, transparent: true }),
      );
      mesh.add(lines);
      this.scene.add(mesh);
      this.regions.push({
        layer,
        mesh,
        border: lines,
        heights: HEIGHTS[layer](near),
        colors: {
          states: [land, far, far],
          districts: [land, state, far],
          wards: [land, home, homeEdge.clone().lerp(home, near)],
          navi: [land, home, home],
        }[layer] as Region['colors'],
        order,
      });
    }
  }

  resize(width: number, height: number, free: { x: number; y: number; w: number; h: number }) {
    this.width = width;
    this.height = height;
    this.free = free;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    // Slide the picture so that the camera's target sits in the middle of the free area.
    const dx = (free.x + free.w / 2 - 0.5) * width;
    const dy = (free.y + free.h / 2 - 0.5) * height;
    this.camera.setViewOffset(width, height, -dx, -dy, width, height);
  }

  /** Distance at which a view's span fits the free area. */
  private fit(view: (typeof VIEWS)[number]) {
    const perUnit = 2 * Math.tan((FOV * Math.PI) / 360);
    const tall = (view.span[1] * Math.sin((view.pitch * Math.PI) / 180)) / this.free.h;
    const wide = view.span[0] / (this.free.w * (this.width / this.height));
    return (Math.max(tall, wide) * 1.12) / perUnit;
  }

  /** `rise` (0 → 1) lifts the country out of the sea when the map first appears. */
  render(progress: number, rise: number): Frame {
    const from = Math.min(Math.floor(progress), LAST - 1);
    const t = progress - from;
    const a = VIEWS[from];
    const b = VIEWS[from + 1];
    const da = this.fit(a);
    const db = this.fit(b);
    const distance = mixLog(da, db, t);
    // Heights follow the place, not the camera, which stands further back on narrow screens.
    const size = 2.1 * mixLog(a.span[0], b.span[0], t);

    // Moving the target in step with the distance keeps the destination drifting
    // straight to the centre instead of swinging past it.
    const focus = a.at.clone().lerp(b.at, (da - distance) / (da - db));
    const pitch = (mix(a.pitch, b.pitch, t) * Math.PI) / 180;
    const yaw = (mix(a.yaw, b.yaw, t) * Math.PI) / 180;
    this.camera.position
      .set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch))
      .multiplyScalar(distance)
      .add(focus);
    this.camera.near = distance * 0.1;
    this.camera.far = distance * 6;
    this.camera.lookAt(focus);
    this.camera.updateProjectionMatrix();
    this.camera.updateMatrixWorld();

    // The light and its shadow area shrink together with the view.
    const reach = distance * 0.62;
    this.sun.position.set(-0.75, 1.05, -0.5).multiplyScalar(distance).add(focus);
    this.sun.target.position.copy(focus);
    const box = this.sun.shadow.camera;
    box.left = box.bottom = -reach;
    box.right = box.top = reach;
    box.near = distance * 0.1;
    box.far = distance * 3;
    box.updateProjectionMatrix();
    this.sun.shadow.normalBias = distance * 0.0008;

    // Country → state: the state rises as one block first, then the cities rise on top of it.
    const stateUp = smooth(clamp(t / 0.6));
    const cityUp = smooth(clamp((t - 0.45) / 0.55));

    for (const r of this.regions) {
      const city = r.layer === 'wards' || r.layer === 'navi';
      const up = smooth(clamp(rise * 1.8 - r.order * 0.8));
      let height: number;
      if (from === 0) {
        height =
          mix(r.heights[0], city ? r.heights[1] - LIFT : r.heights[1], stateUp) +
          (city ? LIFT * cityUp : 0);
        // Stay a hair above the state until the lift begins.
        if (city) height = Math.max(height, mix(0.02, PLATEAU, stateUp) + 0.0007);
        r.mesh.material.color.lerpColors(
          r.colors[0],
          city ? this.colors.state : r.colors[1],
          stateUp,
        );
        if (city) r.mesh.material.color.lerp(r.colors[1], cityUp);
      } else {
        // State → city: regions set off one after another, spreading out from home.
        const own = smooth(clamp(t * 1.5 - r.order * 0.5));
        height = mix(r.heights[1], r.heights[2], own);
        r.mesh.material.color.lerpColors(r.colors[1], r.colors[2], own);
      }
      r.mesh.scale.y = Math.max(height * size * up, distance * (city ? 2e-4 : 1e-4));
      const shown = {
        states: 0.55,
        districts: progress * 0.22,
        wards: (progress - 1) * 0.7,
        navi: (progress - 1) * 0.25,
      }[r.layer];
      r.border.material.opacity = clamp(shown, 0, 0.6) * up;
      r.border.visible = r.border.material.opacity > 0.01;
    }
    this.renderer.render(this.scene, this.camera);

    return {
      pins: this.pins.map(({ at, region }) => {
        const p = at
          .clone()
          .setY(region?.mesh.scale.y ?? 0)
          .project(this.camera);
        return { x: ((p.x + 1) / 2) * this.width, y: ((1 - p.y) / 2) * this.height };
      }),
      pxPerKm: this.height / (2 * Math.tan((FOV * Math.PI) / 360) * distance) / KM_PER_UNIT,
    };
  }

  dispose() {
    for (const r of this.regions) {
      r.mesh.geometry.dispose();
      r.mesh.material.dispose();
      r.border.geometry.dispose();
      r.border.material.dispose();
    }
    this.renderer.dispose();
  }
}
