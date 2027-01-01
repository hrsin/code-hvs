import { T, type N } from './tsl';
const { fract, sin, dot, vec2 } = T;
export const hash1 = (p: N): N => fract(sin(p.mul(127.1)).mul(43758.5453));
export const hash2 = (p: N): N => fract(sin(dot(p, vec2(127.1, 311.7))).mul(43758.5453));
