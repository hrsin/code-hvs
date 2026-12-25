type RGB = [number, number, number];

const RED: RGB = [1, 0.075, 0.03];

const TEAL: RGB = [0.12, 0.85, 0.8];

const AMBER: RGB = [1, 0.62, 0.12];

const GREEN: RGB = [0.35, 0.95, 0.42];

const ROSE: RGB = [1, 0.12, 0.42];

const BLUE: RGB = [0.2, 0.55, 1];

/** Names for signs, none of them real. The Works keeps its own. */
export const NAMES: [string, RGB][] = [
  ['VESPER', ROSE],
  ['HALO BAR', AMBER],
  ['COMET CLUB', TEAL],
  ['MOONMILK', GREEN],
  ['ZEPHYR', BLUE],
  ['KAIROS', RED],
  ['ARCADE', AMBER],
  ['MERIDIA', TEAL],
  ['RIOT RADIO', ROSE],
  ['VELVET', RED],
  ['LANTERN', AMBER],
  ['ROOMS', GREEN],
  ['DRIFT', BLUE],
  ['TONIC', GREEN],
  ['STARLINE', TEAL],
  ['ORBIT AIR', AMBER],
];

export const WORKS: [string, RGB][] = [
  ['PARTS', TEAL],
  ['NOODLES', RED],
  ['NIGHT SHIFT', BLUE],
  ['SCRAP', AMBER],
  ['REPAIRS', TEAL],
  ['HOT BATHS', RED],
  ['DYNAMO', BLUE],
];

export const DYES: [RGB, RGB][] = [
  [
    [0.36, 0.035, 0.025],
    [0.55, 0.46, 0.3],
  ],
  [
    [0.02, 0.17, 0.18],
    [0.55, 0.46, 0.3],
  ],
  [
    [0.5, 0.24, 0.03],
    [0.05, 0.04, 0.035],
  ],
  [
    [0.03, 0.06, 0.16],
    [0.5, 0.42, 0.28],
  ],
];

export const LINEN: RGB[] = [
  [0.6, 0.57, 0.5],
  [0.42, 0.12, 0.08],
  [0.16, 0.28, 0.34],
  [0.55, 0.42, 0.18],
  [0.36, 0.42, 0.3],
  [0.62, 0.6, 0.56],
];
