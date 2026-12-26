import { clearance, flatTo } from './clearance';
import type { Made, Order } from './skyline-ahead';
import { planCity, shapeKey, shapeOf, shapesFor } from './skyline-plan';

/** Plans the skyline and builds its shapes off the page's thread. Must never import three.js: it would be loaded a second time. */
export function make({ route, q }: Order): Made {
  const plan = planCity(clearance(route), q.plain);
  const shapes = new Map(
    shapesFor(plan, q, flatTo(route)).map(([id, lod]) => [
      shapeKey(id, lod),
      shapeOf(id, lod, plan.state),
    ]),
  );
  return { plan, shapes };
}

addEventListener('message', (e: MessageEvent<Order>) => {
  const made = make(e.data);
  const transfer = [...made.shapes.values()].flatMap(({ parts }) =>
    parts.flatMap(([, p]) =>
      [p.pos, p.nor, p.uv, p.cell, p.info, p.aux, p.idx].map((a) => a.buffer as ArrayBuffer),
    ),
  );
  self.postMessage(made, { transfer });
});
