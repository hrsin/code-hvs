import { describe, expect, it } from 'vitest';
import { draggable, LIMIT, range, stretch } from '@core/city/card/drag';

describe('how far a card goes', () => {
  it('follows the pointer inside its range and resists past it', () => {
    expect(stretch(50, -100, 100)).toBe(50);
    expect(stretch(120, -100, 100)).toBeGreaterThan(100);
    expect(stretch(120, -100, 100)).toBeLessThan(120);
    expect(stretch(99999, -100, 100)).toBeLessThan(147);
    expect(stretch(-120, -100, 100)).toBe(-stretch(120, -100, 100));
  });

  it('stops short of the window, and never pushes a card that is already past it', () => {
    expect(range(40, 400, 1440, 160)).toEqual([-32, 160]);
    expect(range(4, 1438, 1440, 160).map(Math.abs)).toEqual([0, 0]);
  });
});

describe('dragging', () => {
  const setup = () => {
    const card = document.createElement('div');
    card.innerHTML = '<span class="grip"></span><button>b</button>';
    card.setPointerCapture = () => {};
    card.getBoundingClientRect = () => new DOMRect(300, 200, 400, 300);
    Object.defineProperty(card, 'clientWidth', { value: 400 });
    document.body.replaceChildren(card);
    const at = draggable(card, card.querySelector<HTMLElement>('.grip')!);
    const send = (type: string, x: number, y: number, on: Element = card, pointerType = 'mouse') =>
      on.dispatchEvent(
        Object.assign(new MouseEvent(type, { bubbles: true, clientX: x, clientY: y, button: 0 }), {
          pointerId: 1,
          pointerType,
        }),
      );
    return { card, at, send };
  };

  it('moves with a mouse, springs back to the limit, and goes home', () => {
    const { card, at, send } = setup();
    send('pointerdown', 350, 250);
    send('pointermove', 380, 260);
    expect(card.style.translate).toBe('30px 10px');
    send('pointermove', 900, 260);
    expect(parseFloat(card.style.translate)).toBeGreaterThan(LIMIT.x);
    send('pointerup', 900, 260);
    expect(parseFloat(card.style.translate)).toBe(LIMIT.x);
    at.home();
    expect(card.style.translate).toBe('');
  });

  it('leaves buttons alone, and a finger to its scrolling, except on the grip', () => {
    const { card, send } = setup();
    send('pointerdown', 350, 250, card.querySelector('button')!);
    send('pointermove', 400, 250);
    expect(card.style.translate).toBe('');
    send('pointerdown', 350, 250, card, 'touch');
    send('pointermove', 400, 250, card, 'touch');
    expect(card.style.translate).toBe('');
    send('pointerdown', 350, 250, card.querySelector('.grip')!, 'touch');
    send('pointermove', 400, 250, card, 'touch');
    expect(card.style.translate).toBe('50px');
  });
});
