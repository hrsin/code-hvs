/** What each kind of device draws. Haze and street glow are in every one of them: they are the look, not an extra. */
export type Tier = 'high' | 'medium' | 'low' | 'phone' | 'off';
export interface Quality {
  /** Most pixels shown, in millions, and the share of them (per side) that is really drawn before upscaling. */
  pixels: number;
  scale: number;
  gi: 'ssgi' | 'gtao' | 'none';
  /** Shadow map size, how many, and how far they reach. */
  shadow: readonly [number, number, number];
  /** Size of the surface scans for the first picture, and the sharper set that follows, if any. */
  scans: 256 | 512;
  sharp: 0 | 1024;
  blur: boolean;
  /** Shares of the full crowd, traffic and rain. */
  traffic: number;
  people: number;
  rain: number;
  /** Metres within which buildings have real piers and roofs, and streets their trees. */
  near: number;
  /** That detail stands only along the camera's own route, and nothing is built or warmed up that only free flight shows (ADR-109). */
  route: boolean;
  /** Most meshes of the skyline recorded together, so that no block is too much for one frame (engine/prepare.ts). */
  piece: number;
  /** Metres of city whose silhouettes are drawn together: longer means fewer draws, but more drawn behind the camera. */
  band: number;
  /** Most neon signs hung on the buildings, those nearest the route first. */
  signs: number;
  /** How many models of vehicle fly (life/fleet): each needs shaders of its own. */
  models: number;
  /** Share of the cars in the canyon. */
  cars: number;
  /** Each design of building in one stone instead of two or three. */
  plain: boolean;
}
/** What every tier but the phone's builds: the whole city, for whoever flies through it. */
const WHOLE = {
  near: 320,
  route: false,
  piece: 32,
  band: 1250,
  signs: Infinity,
  models: Infinity,
  cars: 1,
  plain: false,
} as const;
export const TIERS: Record<Exclude<Tier, 'off'>, Quality> = {
  high: {
    pixels: 3.7,
    scale: 0.67,
    gi: 'ssgi',
    shadow: [2048, 3, 540],
    scans: 512,
    sharp: 1024,
    blur: true,
    traffic: 1,
    people: 1,
    rain: 1,
    ...WHOLE,
  },
  medium: {
    pixels: 2.4,
    scale: 0.62,
    gi: 'gtao',
    shadow: [1536, 3, 420],
    scans: 512,
    sharp: 1024,
    blur: true,
    traffic: 0.75,
    people: 0.75,
    rain: 0.7,
    ...WHOLE,
  },
  low: {
    pixels: 1.6,
    scale: 0.58,
    gi: 'none',
    shadow: [1024, 2, 260],
    scans: 512,
    sharp: 0,
    blur: false,
    traffic: 0.5,
    people: 0.5,
    rain: 0.5,
    ...WHOLE,
  },
  phone: {
    pixels: 1.1,
    scale: 0.67,
    gi: 'none',
    shadow: [1024, 1, 120],
    scans: 256,
    sharp: 0,
    blur: false,
    traffic: 0.35,
    people: 0.35,
    rain: 0.35,
    near: 170,
    route: true,
    piece: Infinity,
    band: Infinity,
    signs: 16,
    models: 4,
    cars: 0.5,
    plain: true,
  },
};
const KEY = 'halcyon:quality';
const NAMES: readonly Tier[] = ['high', 'medium', 'low', 'phone', 'off'];
const remember = (v: string | null): void => {
  try {
    if (v) localStorage.setItem(KEY, v);
    else localStorage.removeItem(KEY);
  } catch {
    /* private mode: nothing is remembered */
  }
};
/** The tier the frame rate settled on, for the next visit. */
export const learned = (t: Tier): void => remember(t);

/** Which tier a device starts in. `?quality=` in the address wins and holds; otherwise what an earlier visit learned; otherwise what the device says of itself. */
export function choose(asked: string | null): { tier: Tier; auto: boolean } {
  if (asked === 'auto') remember(null);
  else if (asked && NAMES.includes(asked as Tier)) return { tier: asked as Tier, auto: false };
  const g = graphics();
  if (!g) return { tier: 'off', auto: false };
  let saved: string | null = null;
  try {
    saved = localStorage.getItem(KEY);
  } catch {
    /* as above */
  }
  if (saved && saved !== 'off' && NAMES.includes(saved as Tier)) {
    return { tier: saved as Tier, auto: true };
  }
  const n = navigator as Navigator & {
    connection?: { saveData?: boolean };
    deviceMemory?: number;
    gpu?: unknown;
  };
  const touch =
    matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches;
  const tier: Tier = touch
    ? 'phone'
    : n.connection?.saveData ||
        n.hardwareConcurrency <= 2 ||
        (n.deviceMemory ?? 8) <= 2 ||
        /Intel\(R\) (HD|UHD)|Mali|Adreno|PowerVR/i.test(g)
      ? 'low'
      : !n.gpu ||
          n.hardwareConcurrency <= 4 ||
          (n.deviceMemory ?? 8) <= 4 ||
          /Intel|Iris|Radeon(\(TM\))? (Vega|Graphics)|GTX (9|10)\d\d|RTX [23]050/i.test(g)
        ? 'medium'
        : 'high';
  return { tier, auto: true };
}
/** Name of the graphics card, or null where there is none worth the name. */
function graphics(): string | null {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return null;
    const x = gl.getExtension('WEBGL_debug_renderer_info');
    const name = String(gl.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|Basic Render|Software/i.test(name) ? null : name;
  } catch {
    return null;
  }
}
