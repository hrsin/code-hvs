import { Matrix4, Quaternion, Vector3, type Group } from 'three/webgpu';
import { makePose } from './path-types';
import type { Timeline } from './timeline';
/** When the lead car flies with the camera on each flight: from, to (0..1), seconds ahead, and where it sits across the frame. `peel` is the side it turns away to; 0 means it eases off and the camera flies over it, because at Experience the way ahead is the billboard. */
const PLAN = [
  { a: 0, b: 0.72, ahead: 0.3, side: 4.5, down: -2.4, peel: 0 },
  { a: 0.1, b: 0.4, ahead: 0.32, side: -4, down: -2.2, peel: 0 },
  { a: 0.42, b: 0.82, ahead: 0.28, side: 4, down: -2.6, peel: -1 },
  { a: 0.08, b: 0.76, ahead: 0.24, side: 5, down: -2.4, peel: 1 },
] as const;
const smooth = (a: number, b: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
/** Flies the comet: waiting beside the first view, then just ahead on every flight, peeling away before each arrival. */
export class Lead {
  private here = makePose();
  private next = makePose();
  private v = new Vector3();
  private m = new Matrix4();
  private q = new Quaternion();
  private up = new Vector3(0, 1, 0);
  private bank = 0;
  constructor(
    private car: Group,
    private line: Timeline,
  ) {}
  update(T: number, time: number, dt: number): void {
    const s = this.line.locate(T);
    const g = this.car;
    const bob = Math.sin(time * 1.1) * 0.12;
    g.visible = true;
    if (s.section === 0 && !s.moving) {
      this.line.rest(0, this.here);
      this.v.set(9.5, -6.2 + bob, -27).applyQuaternion(this.here.turn);
      g.position.copy(this.here.pos).add(this.v);
      g.quaternion
        .setFromAxisAngle(this.up, -0.28)
        .multiply(this.q.setFromAxisAngle(this.v.set(0, 0, 1), -0.05));
      return;
    }
    const plan = s.moving ? PLAN[s.index]! : null;
    if (!plan || s.u < plan.a || s.u > plan.b + 0.12) {
      g.visible = false;
      return;
    }
    const f = this.line.flights[s.index]!;
    const t = s.u * f.duration;
    f.at(t, this.here);
    f.at(t + plan.ahead, this.next);
    const reach = Math.max(24, this.next.pos.distanceTo(this.here.pos));
    const dir = this.next.pos.clone().sub(this.here.pos);
    if (dir.lengthSq() < 1) dir.set(0, 0, -1).applyQuaternion(this.here.turn);
    dir.normalize();
    // joins from behind the camera, leaves in a climbing turn
    const join = s.index === 0 ? 1 : smooth(plan.a, plan.a + 0.1, s.u);
    const away = smooth(plan.b - 0.06, plan.b + 0.12, s.u);
    const side = this.v.crossVectors(dir, this.up).normalize().clone();
    g.position
      .copy(this.here.pos)
      .addScaledVector(
        dir,
        reach * (join * 1.35 - 0.35) + (plan.peel ? away * 70 : -away * (reach + 26)),
      )
      .addScaledVector(side, plan.side + away * away * plan.peel * 90);
    g.position.y += plan.down + bob + (plan.peel ? away * away * 34 : -away * 6.5);
    dir.addScaledVector(side, away * plan.peel * 1.1).normalize();
    if (plan.peel) dir.y += away * 0.35;
    this.m.lookAt(new Vector3(), dir, this.up);
    this.q.setFromRotationMatrix(this.m);
    this.bank += (-(plan.peel * away) * 0.7 - this.bank) * Math.min(1, dt * 4 + (dt === 0 ? 1 : 0));
    g.quaternion.copy(this.q).multiply(this.q.setFromAxisAngle(this.v.set(0, 0, 1), this.bank));
  }
}
