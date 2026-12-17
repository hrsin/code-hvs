// A section's card can be pushed aside to see the city behind it. It follows the pointer within a limit, gives a little
// past it like a spring, and stays where it is left until it is sent home.

/** How far it may go, px, and how much further it can be stretched. */
export const LIMIT = { x: 160, y: 90 };
const GIVE = 46;
const SLOP = 4; // a press this still is a click
const EDGE = 8; // kept between the card and the window's edge

/** Where a pull of `v` px puts it: as pulled between `min` and `max`, then ever less, never more than GIVE past. */
export function stretch(v: number, min: number, max: number): number {
  const over = v > max ? v - max : v < min ? v - min : 0;
  if (!over) return v;
  const give = GIVE * (1 - 1 / (Math.abs(over) / (GIVE * 2) + 1));
  return (over > 0 ? max : min) + Math.sign(over) * give;
}

/** The range of one axis: LIMIT, less where the window ends sooner. `from` and `to` are the card's edges at home. */
export function range(from: number, to: number, size: number, limit: number): [number, number] {
  return [
    Math.min(0, Math.max(-limit, EDGE - from)),
    Math.max(0, Math.min(limit, size - EDGE - to)),
  ];
}

/** Is there a letter at this point of the element? Dragging over text selects it, as anywhere else. */
function onText(el: Element, x: number, y: number): boolean {
  const r = document.createRange();
  for (const n of el.childNodes) {
    if (n.nodeType !== Node.TEXT_NODE || !n.textContent?.trim()) continue;
    r.selectNodeContents(n);
    for (const b of r.getClientRects())
      if (x >= b.left - 3 && x <= b.right + 3 && y >= b.top && y <= b.bottom) return true;
  }
  return false;
}
const CONTROLS = 'a, button, input, select, textarea, label';

/** `grip` works for every pointer; the card's empty parts only for a mouse, since a finger there scrolls it. */
export function draggable(card: HTMLElement, grip: HTMLElement): { home(): void; stop(): void } {
  const at = { x: 0, y: 0 };
  let held: {
    id: number;
    x: number;
    y: number;
    rx: [number, number];
    ry: [number, number];
  } | null = null;
  let moving = false;
  const place = (x: number, y: number) => {
    at.x = x;
    at.y = y;
    card.style.translate = x || y ? `${x.toFixed(1)}px ${y.toFixed(1)}px` : '';
  };

  const down = (e: PointerEvent) => {
    if (held || e.button !== 0) return;
    const target = e.target as Element;
    if (!grip.contains(target)) {
      if (e.pointerType !== 'mouse' || target.closest(CONTROLS)) return;
      const box = card.getBoundingClientRect();
      if (e.clientX - box.left - card.clientLeft >= card.clientWidth) return; // its scrollbar
      if (onText(target, e.clientX, e.clientY)) return;
    }
    const b = card.getBoundingClientRect();
    held = {
      id: e.pointerId,
      x: e.clientX - at.x,
      y: e.clientY - at.y,
      rx: range(b.left - at.x, b.right - at.x, innerWidth, LIMIT.x),
      ry: range(b.top - at.y, b.bottom - at.y, innerHeight, LIMIT.y),
    };
    card.dataset.held = 'true'; // and nothing gets selected on the way
  };
  const move = (e: PointerEvent) => {
    if (e.pointerId !== held?.id) return;
    const x = e.clientX - held.x;
    const y = e.clientY - held.y;
    if (!moving) {
      if (Math.hypot(x - at.x, y - at.y) < SLOP) return;
      moving = true;
      card.setPointerCapture(e.pointerId);
    }
    place(stretch(x, ...held.rx), stretch(y, ...held.ry));
  };
  const up = (e: PointerEvent) => {
    if (e.pointerId !== held?.id) return;
    const { rx, ry } = held;
    held = null;
    moving = false;
    delete card.dataset.held;
    place(Math.min(rx[1], Math.max(rx[0], at.x)), Math.min(ry[1], Math.max(ry[0], at.y)));
  };
  const home = () => {
    held = null;
    moving = false;
    delete card.dataset.held;
    place(0, 0);
  };

  card.addEventListener('pointerdown', down);
  card.addEventListener('pointermove', move);
  card.addEventListener('pointerup', up);
  card.addEventListener('pointercancel', up);
  addEventListener('resize', home);
  return {
    home,
    stop() {
      home();
      card.removeEventListener('pointerdown', down);
      card.removeEventListener('pointermove', move);
      card.removeEventListener('pointerup', up);
      card.removeEventListener('pointercancel', up);
      removeEventListener('resize', home);
    },
  };
}
