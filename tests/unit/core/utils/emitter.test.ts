import { createEmitter } from '@core/utils/emitter';
import { describe, expect, it, vi } from 'vitest';

interface Events {
  progress: { value: number };
  click: { id: string };
}

describe('createEmitter', () => {
  it('delivers typed payloads to subscribers of that event only', () => {
    const e = createEmitter<Events>();
    const onProgress = vi.fn();
    const onClick = vi.fn();
    e.on('progress', onProgress);
    e.on('click', onClick);
    e.emit('progress', { value: 0.5 });
    expect(onProgress).toHaveBeenCalledWith({ value: 0.5 });
    expect(onClick).not.toHaveBeenCalled();
  });

  it('unsubscribes via the returned function, idempotently', () => {
    const e = createEmitter<Events>();
    const cb = vi.fn();
    const off = e.on('click', cb);
    off();
    off();
    e.emit('click', { id: 'a' });
    expect(cb).not.toHaveBeenCalled();
    expect(e.listenerCount()).toBe(0);
  });

  it('once fires a single time', () => {
    const e = createEmitter<Events>();
    const cb = vi.fn();
    e.once('click', cb);
    e.emit('click', { id: 'a' });
    e.emit('click', { id: 'b' });
    expect(cb).toHaveBeenCalledTimes(1);
    expect(e.listenerCount('click')).toBe(0);
  });

  it('isolates a throwing listener', () => {
    const onError = vi.fn();
    const e = createEmitter<Events>({ onError });
    const after = vi.fn();
    e.on('click', () => {
      throw new Error('boom');
    });
    e.on('click', after);
    e.emit('click', { id: 'a' });
    expect(after).toHaveBeenCalled();
    expect(onError).toHaveBeenCalledWith(expect.any(Error), 'click');
  });

  it('is stable when a listener unsubscribes another during emit', () => {
    const e = createEmitter<Events>();
    const second = vi.fn();
    let offSecond = () => {};
    e.on('click', () => offSecond());
    offSecond = e.on('click', second);
    e.emit('click', { id: 'a' }); // snapshot: second still runs this pass
    e.emit('click', { id: 'b' });
    expect(second).toHaveBeenCalledTimes(1);
  });

  it('clear removes everything', () => {
    const e = createEmitter<Events>();
    e.on('click', () => {});
    e.on('progress', () => {});
    expect(e.listenerCount()).toBe(2);
    e.clear();
    expect(e.listenerCount()).toBe(0);
  });
});
