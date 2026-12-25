import * as T from 'three';

// The radio mast beside the contact form: four sections, one for each field. A section stands twisted and dark until
// its field is right, then turns true and lights up; a key press runs up it; a sent message goes out from the top.

export interface Mast {
  /** which fields are right, from the bottom up */
  set(valid: boolean[]): void;
  /** something was typed */
  pulse(): void;
  /** this field was refused */
  fail(field: number): void;
  send(): void;
  dispose(): void;
}

const STEP = 1.22; // a section's height
const BASE = 0.2;
const TWIST = [0.75, -0.95, 1.15, -1.4]; // how far each is turned while it is not right
const half = (i: number) => 0.52 - 0.085 * i; // half its width at joint i
const TURN = new T.Vector3(0, 1, 0);
const GREET = 4.5; // seconds the light goes round for

const NIGHT = {
  sky: 0x9fc4d8,
  ground: 0x10222a,
  sun: 0xcfe2ea,
  ambient: 1.6,
  rim: 2,
  roof: 0x22333a,
  metal: 0x8fa0a4,
  off: 0x20303a,
  on: 0xeebf62,
  haze: 1,
};
const DAY: typeof NIGHT = {
  sky: 0xffffff,
  ground: 0xb8c4cc,
  sun: 0xfff2dd,
  ambient: 2.6,
  rim: 0,
  roof: 0x8d9ba6,
  metal: 0x4d5966,
  off: 0x59636d,
  on: 0xb9822c,
  haze: 0.25,
};
/** The lamps' light, the beacon's, and that of a field to put right. */
const GOLD = 0xeebf62;
const BEACON = 0xffb347;
const ALERT = 0xff6b5e;

/** Draws into `canvas`. Throws where there is no WebGL. */
export function createMast(canvas: HTMLCanvasElement, day: boolean): Mast {
  const look = day ? DAY : NIGHT;
  const blending = day ? T.NormalBlending : T.AdditiveBlending;
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(2, devicePixelRatio));
  renderer.toneMapping = T.ACESFilmicToneMapping;
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(30, 1, 0.1, 60);
  const sun = new T.DirectionalLight(look.sun, 3);
  sun.position.set(-4, 7, 5);
  const rim = new T.DirectionalLight(BEACON, look.rim);
  rim.position.set(5, 3, -5);
  scene.add(new T.HemisphereLight(look.sky, look.ground, look.ambient), sun, rim);
  const world = new T.Group();
  scene.add(world);

  const metal = new T.MeshStandardMaterial({ color: look.metal, metalness: 0.4, roughness: 0.45 });
  const roof = new T.MeshStandardMaterial({ color: look.roof, metalness: 0.2, roughness: 0.8 });
  const add = (
    geometry: T.BufferGeometry,
    material: T.Material,
    [x, y, z]: [number, number, number],
    to: T.Object3D = world,
  ) => {
    const mesh = new T.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    to.add(mesh);
    return mesh;
  };
  const rod = (a: T.Vector3, b: T.Vector3, r: number, to: T.Object3D) => {
    const along = b.clone().sub(a);
    const mesh = new T.Mesh(new T.CylinderGeometry(r, r, along.length(), 8), metal);
    mesh.position.copy(a).addScaledVector(along, 0.5);
    mesh.quaternion.setFromUnitVectors(TURN, along.normalize());
    to.add(mesh);
  };

  // the rooftop
  add(new T.BoxGeometry(4.4, 0.5, 3.4), roof, [0, -0.25, 0]);
  add(new T.BoxGeometry(4.6, 0.05, 3.6), metal, [0, -0.02, 0]);
  add(new T.BoxGeometry(0.9, 0.5, 0.7), roof, [-1.5, 0.3, 0.8]);
  add(new T.CylinderGeometry(0.24, 0.24, 0.08, 24), metal, [-1.5, 0.58, 0.8]);
  add(new T.BoxGeometry(0.5, 0.3, 1.1), roof, [1.6, 0.2, -0.7]);
  add(new T.BoxGeometry(1.3, 0.18, 1.3), metal, [0, 0.12, 0]);

  const soft = softDot();
  const halo = (to: T.Object3D, size: number, color: number, y: number) => {
    const sprite = new T.Sprite(
      new T.SpriteMaterial({
        map: soft,
        color,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: T.AdditiveBlending,
      }),
    );
    sprite.scale.setScalar(size);
    sprite.position.y = y;
    to.add(sprite);
    return sprite.material;
  };

  const sections = TWIST.map((twist, i) => {
    const group = new T.Group();
    group.position.y = BASE + i * STEP;
    world.add(group);
    const [a, b, up] = [half(i), half(i + 1), STEP - 0.06];
    const corner = (k: number, w: number, y: number) =>
      new T.Vector3(k % 4 < 2 ? w : -w, y, k % 4 === 0 || k % 4 === 3 ? w : -w);
    for (let k = 0; k < 4; k++) {
      rod(corner(k, a, 0), corner(k, b, up), 0.035, group);
      rod(corner(k, a, 0), corner(k + 1, a, 0), 0.022, group);
      rod(corner(k, b, up), corner(k + 1, b, up), 0.022, group);
      rod(corner(k, a, 0), corner(k + 1, b, up), 0.016, group);
      rod(corner(k + 1, a, 0), corner(k, b, up), 0.016, group);
    }
    const lamp = new T.MeshBasicMaterial({ color: look.off });
    add(new T.CylinderGeometry(0.05, 0.05, STEP - 0.2, 12), lamp, [0, STEP / 2, 0], group);
    return { group, lamp, twist, halo: halo(group, 2.1, GOLD, STEP / 2), at: 0, to: 0, failed: -9 };
  });

  // the head: a lamp, two beams that go round, and rings that spread
  const head = new T.Group();
  head.position.y = BASE + 4 * STEP;
  world.add(head);
  rod(new T.Vector3(), new T.Vector3(0, 0.5, 0), 0.03, head);
  const bulb = new T.MeshBasicMaterial();
  add(new T.SphereGeometry(0.12, 24, 16), bulb, [0, 0.58, 0], head);
  const bulbHalo = halo(head, 2.6, BEACON, 0.58);
  const beam = beamGeometry();
  const beams = [1, -1].map((side) => {
    const material = new T.MeshBasicMaterial({
      color: BEACON,
      vertexColors: true,
      transparent: true,
      opacity: 0,
      side: T.DoubleSide,
      depthWrite: false,
      blending,
    });
    add(beam, material, [0, 0.58, 0], head).rotation.z = (side * Math.PI) / 2;
    return material;
  });
  const circle = new T.TorusGeometry(1, 0.012, 8, 90);
  const rings = [0, 1, 2].map(() => {
    const ring = add(
      circle,
      new T.MeshBasicMaterial({ color: BEACON, transparent: true, opacity: 0, depthWrite: false }),
      [0, 0.58, 0],
      head,
    );
    ring.rotation.x = Math.PI / 2;
    return ring;
  });
  const spark = add(
    new T.SphereGeometry(0.09, 16, 12),
    new T.MeshBasicMaterial({ color: day ? look.on : 0xffffff }),
    [0, 0, 0],
  );
  spark.visible = false;
  const glow = new T.PointLight(GOLD, 0, 9);
  glow.position.set(0, 2, 1.6);
  world.add(glow);

  const off = new T.Color(look.off);
  const on = new T.Color(look.on);
  const now = () => performance.now() / 1000;
  let yaw = 0.5;
  let spin = 0;
  let held: number | null = null;
  let typed = -9;
  let sent = -9;
  let seen = false;
  let raf = 0;
  let last = now();

  const frame = () => {
    raf = 0;
    const t = now();
    const dt = Math.min(0.05, t - last);
    last = t;
    const calm = still.matches;
    const ease = calm ? 1 : 1 - Math.exp(-7 * dt);
    const going = t - sent;
    const signal = going < GREET ? Math.min(1, going * 4) * Math.min(1, GREET - going) : 0;

    if (held === null) {
      yaw += spin * dt + (calm ? 0 : dt * 0.1);
      spin *= 0.95;
    }
    world.rotation.y = yaw;

    let lit = 0;
    for (const s of sections) {
      // the form empties as a message goes, but the mast stays up until it is out
      s.at += ((signal ? 1 : s.to) - s.at) * ease;
      lit += s.at;
      const shaken = t - s.failed < 0.7;
      const flash = shaken && (calm || Math.sin(t * 70) > 0);
      s.group.rotation.y = s.twist * (1 - s.at) + (shaken && !calm ? Math.sin(t * 60) * 0.06 : 0);
      if (flash) s.lamp.color.set(ALERT);
      else s.lamp.color.copy(off).lerp(on, s.at);
      s.halo.color.set(flash ? ALERT : GOLD);
      s.halo.opacity = (flash ? 0.9 : s.at * 0.5) * look.haze;
    }
    glow.intensity = lit * 4;
    const ready = lit > 3.9;
    bulb.color.set(signal ? 0xffe9c0 : ready ? BEACON : 0x3a2a14);
    bulbHalo.opacity = signal || (ready ? 0.35 : 0);
    for (const b of beams) b.opacity = signal * 0.6;
    head.rotation.y = calm ? 0 : going < GREET ? going * 2.4 : 0;
    rings.forEach((ring, i) => {
      const q = calm ? 0 : (going - i * 0.45) / 1.8;
      const here = q > 0 && q < 1;
      ring.visible = here;
      if (here) ring.scale.setScalar(0.2 + q * 3);
      ring.material.opacity = (1 - q) * 0.9;
    });
    const p = (t - typed) / 0.55;
    spark.visible = p > 0 && p < 1 && !calm;
    spark.position.y = BASE + p * 4 * STEP;

    renderer.render(scene, camera);
    // at rest with reduced motion there is nothing to draw but what is going on
    if (seen && (!calm || going < GREET || sections.some((s) => t - s.failed < 0.8))) wake();
  };
  const wake = () => {
    raf ||= requestAnimationFrame(frame);
  };

  const fit = () => {
    const { clientWidth: w, clientHeight: h } = canvas;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.position.set(0, 4.3, Math.max(15, 9.5 / camera.aspect));
    camera.lookAt(0, 2.9, 0);
    camera.updateProjectionMatrix();
    frame(); // a resized canvas is empty until it is drawn
  };

  // it can be turned by hand
  const down = (e: PointerEvent) => {
    held = e.clientX;
    canvas.setPointerCapture(e.pointerId);
  };
  const move = (e: PointerEvent) => {
    if (held === null) return;
    const by = (e.clientX - held) * 0.01;
    yaw += by;
    spin = still.matches ? 0 : by * 30;
    held = e.clientX;
    wake();
  };
  const up = () => {
    held = null;
  };
  canvas.addEventListener('pointerdown', down);
  canvas.addEventListener('pointermove', move);
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', up);
  const eye = new IntersectionObserver(([e]) => {
    seen = e!.isIntersecting;
    if (seen) wake();
  });
  eye.observe(canvas);
  const ro = new ResizeObserver(fit);
  ro.observe(canvas);

  return {
    set(valid) {
      sections.forEach((s, i) => (s.to = valid[i] ? 1 : 0));
      wake();
    },
    pulse() {
      if (now() - typed > 0.5) typed = now();
      wake();
    },
    fail(field) {
      if (sections[field]) sections[field].failed = now();
      wake();
    },
    send() {
      sent = now();
      wake();
    },
    dispose() {
      cancelAnimationFrame(raf);
      raf = -1; // and nothing asks for another frame
      eye.disconnect();
      ro.disconnect();
      canvas.removeEventListener('pointerdown', down);
      canvas.removeEventListener('pointermove', move);
      canvas.removeEventListener('pointerup', up);
      canvas.removeEventListener('pointercancel', up);
      scene.traverse((o) => {
        if (!(o instanceof T.Mesh || o instanceof T.Sprite)) return;
        o.geometry.dispose();
        (o.material as T.Material).dispose();
      });
      soft.dispose();
      renderer.dispose();
      renderer.forceContextLoss(); // a browser allows few of them, and the city needs its own
    },
  };
}

/** A round spot that fades to nothing. */
function softDot(): T.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgb(255 255 255)');
  g.addColorStop(0.2, 'rgb(255 255 255 / 0.45)');
  g.addColorStop(1, 'rgb(255 255 255 / 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return new T.CanvasTexture(canvas);
}

/** A cone from its point down, fading towards its wide end. */
function beamGeometry(): T.ConeGeometry {
  const long = 3.1;
  const g = new T.ConeGeometry(0.5, long, 32, 12, true);
  g.translate(0, -long / 2, 0);
  const at = g.getAttribute('position');
  const colors = new Float32Array(at.count * 4).fill(1);
  for (let i = 0; i < at.count; i++) colors[i * 4 + 3] = Math.max(0, 1 + at.getY(i) / long) ** 1.6;
  g.setAttribute('color', new T.BufferAttribute(colors, 4));
  return g;
}
