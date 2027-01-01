// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { setUpHeatmap } from '@ui/lib/heatmap';

let disconnects = 0;
class FakeObserver {
  observe() {}
  disconnect() {
    disconnects += 1;
  }
}

afterEach(() => {
  disconnects = 0;
  document.body.innerHTML = '';
  vi.unstubAllGlobals();
});

describe('setUpHeatmap', () => {
  it('returns a cleanup that stops watching the frame and its controls', () => {
    vi.stubGlobal('ResizeObserver', FakeObserver);
    document.body.innerHTML = `<div data-heatmap data-cols="20" data-rows="50">
      <input type="radio" name="heat-page" value="/" checked />
      <input type="radio" name="heat-device" value="desktop" checked />
      <div data-heat-viewport><div data-heat-stage><iframe data-heat-frame></iframe>
      <div data-heat-cells></div></div></div>
      <script type="application/json" data-heat-data>{"/|desktop":{"1,2":3}}</script></div>`;
    const root = document.querySelector<HTMLElement>('[data-heatmap]')!;
    const cleanup = setUpHeatmap(root);
    expect(root.querySelectorAll('[data-heat-cells] span')).toHaveLength(1);
    cleanup();
    expect(disconnects).toBe(1);
  });
});
