import { describe, expect, it, vi } from 'vitest';
import { runChunked, yieldToMain } from '@core/utils/chunked';

/** A fake clock where each step "takes" a set number of ms. */
function clockedSteps(costs: number[]) {
  let t = 0;
  const log: string[] = [];
  const steps = costs.map((cost, i) => () => {
    log.push(`s${i}`);
    t += cost;
  });
  const pause = vi.fn(async () => {
    log.push('yield');
  });
  return { steps, log, pause, now: () => t };
}

describe('runChunked', () => {
  it('runs every step in order and yields once the budget is spent', async () => {
    const { steps, log, pause, now } = clockedSteps([20, 25, 10, 50, 5]);
    await expect(runChunked(steps, { budgetMs: 40, now, yield: pause })).resolves.toBe(true);
    // 20+25 = 45 ≥ 40 → yield; 10+50 = 60 → yield; then the last step.
    expect(log).toEqual(['s0', 's1', 'yield', 's2', 's3', 'yield', 's4']);
  });

  it('never yields when everything fits the budget', async () => {
    const { steps, pause, now } = clockedSteps([1, 1, 1]);
    await runChunked(steps, { budgetMs: 40, now, yield: pause });
    expect(pause).not.toHaveBeenCalled();
  });

  it('stops before the next step once cancelled', async () => {
    const { steps, log, pause, now } = clockedSteps([50, 50, 50]);
    let stop = false;
    pause.mockImplementation(async () => {
      log.push('yield');
      stop = true;
    });
    await expect(
      runChunked(steps, { budgetMs: 40, now, yield: pause, cancelled: () => stop }),
    ).resolves.toBe(false);
    expect(log).toEqual(['s0', 'yield']);
  });

  it('yieldToMain prefers scheduler.yield', async () => {
    const yieldFn = vi.fn(() => Promise.resolve());
    vi.stubGlobal('scheduler', { yield: yieldFn });
    await yieldToMain();
    expect(yieldFn).toHaveBeenCalledOnce();
    vi.unstubAllGlobals();
    await expect(yieldToMain()).resolves.toBeUndefined(); // setTimeout fallback
  });
});
