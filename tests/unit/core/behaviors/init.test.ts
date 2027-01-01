// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  destroyBehaviors,
  hasBehaviors,
  initBehaviors,
  parseBehaviorNames,
} from '@core/behaviors/init';
import { clearBehaviors, registerBehavior } from '@core/behaviors/registry';

function fixture(html: string): HTMLElement {
  document.body.innerHTML = html;
  return document.body;
}

describe('behavior runtime', () => {
  const calls: string[] = [];
  const attachA = vi.fn((el: HTMLElement, opts: Record<string, unknown>) => {
    calls.push(`attach a ${el.id} ${JSON.stringify(opts)}`);
    return () => calls.push(`cleanup a ${el.id}`);
  });

  beforeEach(() => {
    calls.length = 0;
    attachA.mockClear();
    clearBehaviors();
    registerBehavior({ name: 'a', attach: attachA });
    registerBehavior({
      name: 'b',
      attach: (el) => {
        calls.push(`attach b ${el.id}`);
        return () => calls.push(`cleanup b ${el.id}`);
      },
    });
  });

  afterEach(() => {
    destroyBehaviors();
    document.body.innerHTML = '';
    vi.restoreAllMocks();
  });

  it('attaches every listed behavior with its own opts, then cleans up', () => {
    const root = fixture(
      `<button id="x" data-behavior="a b" data-behavior-opts='{"a":{"strength":0.4}}'></button>`,
    );
    expect(initBehaviors(root)).toBe(1);
    expect(calls).toEqual(['attach a x {"strength":0.4}', 'attach b x']);
    expect(hasBehaviors(document.getElementById('x')!)).toBe(true);

    destroyBehaviors(root);
    expect(calls.slice(2)).toEqual(['cleanup a x', 'cleanup b x']);
    expect(hasBehaviors(document.getElementById('x')!)).toBe(false);
  });

  it('is idempotent and can re-attach after destroy', () => {
    const root = fixture(`<div id="y" data-behavior="a"></div>`);
    initBehaviors(root);
    initBehaviors(root);
    expect(attachA).toHaveBeenCalledTimes(1);
    destroyBehaviors(root);
    initBehaviors(root);
    expect(attachA).toHaveBeenCalledTimes(2);
  });

  it('includes the root element itself and de-duplicates names', () => {
    fixture(`<section id="r" data-behavior="a a"></section>`);
    initBehaviors(document.getElementById('r')!);
    expect(attachA).toHaveBeenCalledTimes(1);
    expect(parseBehaviorNames('  a   b a ')).toEqual(['a', 'b']);
  });

  it('warns (dev) on unknown behaviors and still attaches known ones', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    fixture(`<div id="z" data-behavior="nope a"></div>`);
    initBehaviors();
    expect(warn).toHaveBeenCalledWith('[code-hvs]', 'Unknown behavior "nope"', expect.anything());
    expect(attachA).toHaveBeenCalledTimes(1);
  });

  it('handles malformed or non-object opts JSON with empty opts', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    fixture(
      `<div id="j1" data-behavior="a" data-behavior-opts="{bad json"></div>` +
        `<div id="j2" data-behavior="a" data-behavior-opts="[1,2]"></div>`,
    );
    initBehaviors();
    expect(calls).toEqual(['attach a j1 {}', 'attach a j2 {}']);
    expect(warn).toHaveBeenCalledTimes(2);
  });

  it('isolates a behavior that throws on attach or cleanup', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    registerBehavior({
      name: 'boom',
      attach: () => {
        throw new Error('x');
      },
    });
    registerBehavior({
      name: 'badclean',
      attach: () => () => {
        throw new Error('y');
      },
    });
    fixture(`<div id="t" data-behavior="boom badclean a"></div>`);
    initBehaviors();
    expect(attachA).toHaveBeenCalledTimes(1);
    destroyBehaviors();
    expect(calls).toContain('cleanup a t');
    expect(warn).toHaveBeenCalledTimes(2);
  });
});
