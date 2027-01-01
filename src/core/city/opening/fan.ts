/**
 * The drawing on the gates: half a fan, left of the seam (the other leaf is its mirror image). Its middle is 0, 0, where
 * the seam meets the sill; x runs to the left below zero and y upwards below zero, as SVG counts. Made into paths while
 * the site is built, so the page carries only the result.
 */
export const PAIRS = 9;
/** degrees from one ray to the next */
export const STEP = 90 / PAIRS;
/** where the lit part of the fan begins and ends */
const LIT = { from: 128, to: 300 } as const;
const BLADE = { from: 308, to: 520 } as const;
/** past every corner of every screen: the gate cuts them off */
const FAR = 2600;

const n = (v: number): string => String(Math.round(v * 10) / 10);
/** `deg`: 0 straight up the seam, 90 along the sill. */
const at = (r: number, deg: number): string => {
  const a = (deg * Math.PI) / 180;
  return `${n(-r * Math.sin(a))} ${n(-r * Math.cos(a))}`;
};
const arc = (r: number): string => `M${at(r, 0)}A${n(r)} ${n(r)} 0 0 0 ${at(r, 90)}`;
const ray = (deg: number, from: number, to: number): string => `M${at(from, deg)}L${at(to, deg)}`;
const all = (count: number, one: (i: number) => string): string =>
  Array.from({ length: count }, (_, i) => one(i)).join('');
/** a round top on each blade */
const scallops = (inset: number): string =>
  all(PAIRS, (i) => {
    const [a, b] = [i * STEP + inset, (i + 1) * STEP - inset];
    const half = BLADE.to * Math.sin(((b - a) * Math.PI) / 360);
    return `M${at(BLADE.to, a)}A${n(half)} ${n(half)} 0 0 0 ${at(BLADE.to, b)}`;
  });

/** The bold lines, which carry the light. */
export const BRASS =
  all(PAIRS - 1, (i) => ray((i + 1) * STEP, 118, FAR)) +
  [118, LIT.from, LIT.to, BLADE.from, BLADE.to, 800, 814].map(arc).join('') +
  scallops(0);

/** The thin ones between them. */
export const FINE =
  all(PAIRS, (i) => ray((i + 0.5) * STEP, 566, FAR)) +
  all(PAIRS, (i) => ray((i + 0.5) * STEP, BLADE.from, 414)) +
  scallops(1.5) +
  [414, 420, 1120, 1130].map(arc).join('');

/** Every other blade is of lighter glass. */
export const BLADES = all(PAIRS, (i) => {
  if (i % 2) return '';
  const [a, b] = [i * STEP, (i + 1) * STEP];
  const { from, to } = BLADE;
  return `M${at(from, a)}L${at(to, a)}A${to} ${to} 0 0 0 ${at(to, b)}L${at(from, b)}A${from} ${from} 0 0 1 ${at(from, a)}Z`;
});

/** Half of a stepped tower in the middle of the fan: the other half is on the other leaf. */
export const TOWER = 'M0 -106L-3.5 -84H-11V-64H-21V-42H-32V-20H-44V0H0Z';
export const WINDOWS = 'M-5.5 -78V0M-15.5 -58V0M-26 -36V0M-38 -14V0';
