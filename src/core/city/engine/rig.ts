import * as THREE from 'three';
import { sample, TOTAL } from './timeline';
import { DESK, MULLIONS } from './world/deck';
import { PROJECTS_EYE, ROOM, SITES } from './layout';
import { METRO, escortHead, escortLeg } from './world/metro';
import { lerp, smoothstep } from './util';

// The camera path: a Catmull-Rom spline through stations (where sections are read) and via
// points (which shape the flights between them). Position and look-at target have their own
// splines, so the camera can swoop while its gaze stays on the next subject.

interface Key {
  p: [number, number, number];
  t: [number, number, number];
  fov: number;
  /** Horizontal frame shift (fraction of width): positive moves the subject right, leaving room for text on the left. */
  shift: number;
  /** Max metres the camera drifts toward its subject while the section is read (default 5). */
  dolly?: number;
}

const m = SITES.monolith;
const car = SITES.plaza.car;
const dt = SITES.datatower;

const KEYS: Key[] = [
  { p: [90, 440, 400], t: [-30, 290, -1000], fov: 52, shift: 0 }, // 0 hero: above the towers, moons ahead
  // Hero → about: dive out of the sky north of the city into the avenue, down past the metro to below the
  // experience billboard, then climb up the tower's face, the gaze tilting from its foot to its crown, and swing
  // out to the billboard. Inside the city the path keeps to the avenue (|x| ≤ 6), so no tower is cut down for it.
  { p: [2, 175, 130], t: [4, 70, -150], fov: 52, shift: 0 },
  { p: [0, 95, -60], t: [24, 55, -250], fov: 54, shift: 0 },
  { p: [1, 62, -170], t: [m.x - m.w / 2, 125, m.z], fov: 60, shift: 0 }, // below the billboard, above the metro deck
  { p: [-5, 132, -192], t: [m.x - m.w / 2, 255, m.z - 6], fov: 58, shift: 0.05 }, // climbing: looking up the tower
  { p: [-62, 150, -172], t: [m.x - m.w / 2, 150, m.z], fov: 48, shift: 0.2 }, // 5 about: monolith billboard
  // About → projects: drop down beside the metro station, ride along with the escort train
  // (blended in apply()), then peel off and down to the plaza. All east of the viaduct.
  { p: [11, METRO.y + 8, -205], t: [1.5, METRO.y + 2, -262], fov: 50, shift: 0.05 },
  { p: [17, 26, -398], t: [car.x - 4, 3, car.z], fov: 46, shift: 0.18 },
  {
    p: [PROJECTS_EYE.x, PROJECTS_EYE.y, PROJECTS_EYE.z],
    t: [car.x, 2.35, car.z],
    fov: 40,
    shift: 0.2,
  }, // 8 projects: the car on its stage, ringed by the project cards
  // Projects → skills: straight up out of the plaza and over the train line, in the open air
  // above the avenue (x stays inside the avenue's ±19 m), never through a block.
  { p: [12, 46, -466], t: [-10, 80, -560], fov: 48, shift: 0.05 },
  { p: [10, 104, -520], t: [dt.x + dt.w / 2, 116, dt.z - 4], fov: 52, shift: -0.2 }, // 10 skills: data tower, from above the avenue
  // Skills → contact: down the avenue, out over the low blocks south of the deck tower (kept
  // under 135 m by a zone), round to face its glass front, through it, and round behind the chair.
  { p: [4, 132, -700], t: [24, 138, -840], fov: 50, shift: 0 },
  { p: [18, ROOM.y + 2.4, -846], t: [ROOM.x0 + 3, ROOM.y + 1.6, ROOM.z0], fov: 50, shift: 0 },
  {
    p: [(ROOM.x0 + MULLIONS[0]) / 2, ROOM.y + 1.9, ROOM.z0 - 5],
    t: [DESK.x, DESK.y + 1.1, DESK.z],
    fov: 52,
    shift: 0,
  },
  {
    p: [DESK.x - 2.6, DESK.y + 1.8, DESK.z + 0.5],
    t: [DESK.x, DESK.y + 1.0, DESK.z - 0.2],
    fov: 54,
    shift: 0.1,
  },
  {
    p: [DESK.x + 1.1, DESK.y + 1.85, DESK.z + 3.2],
    t: [DESK.x - 3, DESK.y - 1.5, DESK.z - 50],
    fov: 54,
    shift: 0.2,
    dolly: 0.35,
  }, // 15 contact: inside the studio
];
const STATIONS = [0, 5, 8, 10, 15];

/**
 * Points along the camera's whole flight (before the train ride, dolly and pointer offsets,
 * which only move it a few metres, or along the avenue). The city generator keeps every tower
 * under these with clearance, so tall towers never stand in the camera's way.
 */
export function cameraCorridor(samples = 3000): THREE.Vector3[] {
  // Run the real rig over the whole timeline (train ride and hold dollies included), plus the
  // raw spline for good measure.
  const rig = new CameraRig();
  rig.reducedMotion = true;
  const cam = new THREE.PerspectiveCamera();
  const curve = new THREE.CatmullRomCurve3(
    KEYS.map((k) => new THREE.Vector3(...k.p)),
    false,
    'centripetal',
  );
  const out: THREE.Vector3[] = [];
  for (let i = 0; i <= samples; i++) {
    rig.apply(cam, (i / samples) * TOTAL, 0, 1600, 900, 0);
    out.push(cam.position.clone(), curve.getPoint(i / samples));
  }
  return out;
}

export class CameraRig {
  private posCurve = new THREE.CatmullRomCurve3(
    KEYS.map((k) => new THREE.Vector3(...k.p)),
    false,
    'centripetal',
  );
  private tgtCurve = new THREE.CatmullRomCurve3(
    KEYS.map((k) => new THREE.Vector3(...k.t)),
    false,
    'centripetal',
  );
  private pos = new THREE.Vector3();
  private tgt = new THREE.Vector3();
  private follow = new THREE.Vector3();
  private look = new THREE.Vector3();
  private dir = new THREE.Vector3();
  private right = new THREE.Vector3();
  private up = new THREE.Vector3();
  /** Smoothed pointer, -1..1. */
  pointer = new THREE.Vector2();
  private pointerTarget = new THREE.Vector2();
  /** Last horizontal shift so the UI layer can match its layout. */
  shift = 0;
  reducedMotion = false;

  setPointer(x: number, y: number): void {
    this.pointerTarget.set(x, y);
  }

  apply(
    camera: THREE.PerspectiveCamera,
    T: number,
    dt: number,
    width: number,
    height: number,
    time: number,
  ): void {
    const s = sample(T);
    const a = STATIONS[s.from];
    const b = STATIONS[s.to];
    const param = lerp(a, b, s.flight);
    const u = param / (KEYS.length - 1);
    this.posCurve.getPoint(u, this.pos);
    this.tgtCurve.getPoint(u, this.tgt);

    // Ride with the escort train: for the middle of the about → projects flight the camera holds
    // station beside the lead car, matching its speed, looking down the line ahead of it.
    if (s.from === 1 && s.to === 2) {
      const f = escortLeg(T);
      const w = smoothstep(0.06, 0.26, f) * (1 - smoothstep(0.64, 0.84, f));
      if (w > 0) {
        const head = escortHead(T);
        this.follow.set(11, METRO.y + 4.2, head + 17);
        this.look.set(1.5, METRO.y + 2.2, head - 60);
        this.pos.lerp(this.follow, w);
        this.tgt.lerp(this.look, w);
      }
    }

    // Slow dolly toward the subject while a section is being read, so the frame never feels frozen.
    if (s.from === s.to) {
      this.dir.subVectors(this.tgt, this.pos);
      const dist = this.dir.length();
      this.pos.addScaledVector(
        this.dir.normalize(),
        Math.min(dist * 0.035, KEYS[a].dolly ?? 5) * smoothstep(0, 1, s.hold),
      );
    }

    const i0 = Math.floor(param);
    const i1 = Math.min(i0 + 1, KEYS.length - 1);
    const f = smoothstep(0, 1, param - i0);
    const fov = lerp(KEYS[i0].fov, KEYS[i1].fov, f);
    const shift = lerp(KEYS[i0].shift, KEYS[i1].shift, f);

    // Damped pointer look: small yaw/pitch offsets around the target, plus a little parallax.
    const k = 1 - Math.exp(-dt * 3);
    if (this.reducedMotion) this.pointerTarget.set(0, 0);
    this.pointer.lerp(this.pointerTarget, k);
    this.dir.subVectors(this.tgt, this.pos);
    const dist = this.dir.length();
    this.dir.normalize();
    this.right.crossVectors(this.dir, THREE.Object3D.DEFAULT_UP).normalize();
    this.up.crossVectors(this.right, this.dir).normalize();
    const idle = this.reducedMotion ? 0 : Math.sin(time * 0.21) * 0.6;
    this.tgt.addScaledVector(this.right, (this.pointer.x * 0.1 + idle * 0.01) * dist);
    this.tgt.addScaledVector(this.up, this.pointer.y * 0.05 * dist);
    this.pos.addScaledVector(this.right, -this.pointer.x * 0.008 * dist);

    camera.position.copy(this.pos);
    camera.lookAt(this.tgt);

    // Portrait screens put text below the subject instead of beside it.
    const portrait = width / height < 0.9;
    const fovP = portrait ? Math.min(75, fov * (0.9 / (width / height)) ** 0.5) : fov;
    if (camera.fov !== fovP) {
      camera.fov = fovP;
    }
    this.shift = portrait ? 0 : shift;
    const ox = -this.shift * width;
    const oy = portrait ? height * 0.14 : 0;
    camera.setViewOffset(width, height, ox, oy, width, height);
    camera.updateProjectionMatrix();
  }
}
