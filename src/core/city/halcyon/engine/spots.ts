import type { PerspectiveCamera } from 'three/webgpu';
import type { Spot } from '../../place';
import { DECK, FRONT, PANEL } from '../city/marks/deck/plan';
import { PANE, ROOM_AT } from '../city/marks/room/plan';
import type { P3 } from '../city/kit';

/** Half a panel's width, its foot, and how far from the turntable's middle the floor before it begins, in metres. */
const HALF = 1.35;
const FOOT = PANEL - 1.7;
const BEFORE = 3.6;
/** Eye level in the room: the bars lean a little on the page, and are told apart where the form is read. */
const EYE = 1.6;

const [X, Y, Z] = DECK.at;
const s = Math.sin(FRONT);
const c = Math.cos(FRONT);
const side = (e: number): P3 => [
  X + s * DECK.arc + c * HALF * e,
  Y + FOOT,
  Z + c * DECK.arc - s * HALF * e,
];
/** Left and right of the spot, its top and its foot. */
const PROJECTS: readonly P3[] = [
  side(-1),
  side(1),
  [X + s * DECK.arc, Y + FOOT, Z + c * DECK.arc],
  [X - s * BEFORE, Y, Z - c * BEFORE],
];
const room = (x: number, y: number): P3 => [ROOM_AT[0] + x, ROOM_AT[1] + y, ROOM_AT[2] + PANE.z];
const middle = (PANE.x0 + PANE.x1) / 2;
const CONTACT: readonly P3[] = [
  room(PANE.x0, EYE),
  room(PANE.x1, EYE),
  room(middle, PANE.h),
  room(middle, 0),
];

/**
 * Where on a page of `w` by `h` pixels the thing stands that the page's plate goes by. At Projects: the front panel's
 * sides, from its foot down to the floor before the turntable. At Contact: the pane of the window at the page's left.
 * Null at the other stops, and when it is behind the camera, whose matrices have to be up to date.
 */
export function spotOf(section: number, cam: PerspectiveCamera, w: number, h: number): Spot | null {
  const of = section === 2 ? PROJECTS : section === 4 ? CONTACT : null;
  if (!of) return null;
  const at: { x: number; y: number }[] = [];
  const p = cam.position.clone();
  for (const q of of) {
    p.set(...q).applyMatrix4(cam.matrixWorldInverse);
    if (p.z > -cam.near) return null;
    p.applyMatrix4(cam.projectionMatrix);
    at.push({ x: ((p.x + 1) / 2) * w, y: ((1 - p.y) / 2) * h });
  }
  const [a, b, top, foot] = at as [
    { x: number; y: number },
    { x: number; y: number },
    { x: number; y: number },
    { x: number; y: number },
  ];
  // the lower of a panel's two corners, so that nothing placed under it covers the other
  const y = section === 2 ? Math.max(a.y, b.y, top.y) : top.y;
  return {
    x: Math.min(a.x, b.x),
    y,
    w: Math.abs(b.x - a.x),
    h: Math.max(0, foot.y - y),
  };
}
