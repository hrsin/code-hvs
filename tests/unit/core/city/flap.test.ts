import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const calm = { matches: false };
vi.stubGlobal('matchMedia', () => calm);
const { board, fitted } = await import('@core/city/action/flap');

const cells = (text: string, size: number) =>
  fitted(text, size).map((letter) => {
    const i = document.createElement('i');
    i.textContent = letter;
    return i;
  });
const read = (c: HTMLElement[]) => c.map((i) => i.textContent).join('');

describe('the departure board', () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => {
    vi.useRealTimers();
    calm.matches = false;
  });

  it('pads a short word and cuts a long one', () => {
    expect(fitted('Go', 4)).toEqual(['G', 'o', ' ', ' ']);
    expect(fitted('Going', 3)).toEqual(['G', 'o', 'i']);
  });

  it('turns its way to the new word and then holds still', () => {
    const c = cells('See it', 8);
    board(c).show('To About');
    vi.advanceTimersByTime(1000);
    expect(read(c)).toBe('To About');
    expect(vi.getTimerCount()).toBe(0);
  });

  it('ends on the last word asked for, however quickly they come', () => {
    const c = cells('See it', 8);
    const b = board(c);
    b.show('To About');
    vi.advanceTimersByTime(100);
    b.show('See it');
    vi.advanceTimersByTime(1000);
    expect(read(c)).toBe('See it  ');
  });

  it('changes at once with reduced motion, and stops when told to', () => {
    calm.matches = true;
    const c = cells('See it', 8);
    const b = board(c);
    b.show('To About');
    expect(read(c)).toBe('To About');
    calm.matches = false;
    b.show('See it');
    b.stop();
    expect(vi.getTimerCount()).toBe(0);
  });
});
