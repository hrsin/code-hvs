import { describe, expect, it } from 'vitest';
import { agentRunSchema, formatMs, stepOffsets, summarizeRun } from '@core/ai/agentRun';
import sample from '../../../../src/lab/agents/sample-run.json';

describe('agent run', () => {
  it('the sample run validates, is marked mock, and ends with an answer', () => {
    const run = agentRunSchema.parse(sample);
    expect(run.mock).toBe(true);
    expect(run.steps.at(-1)!.kind).toBe('answer');
  });

  it('summarises steps by kind and total time; offsets accumulate', () => {
    const run = agentRunSchema.parse(sample);
    const s = summarizeRun(run);
    expect(s.steps).toBe(run.steps.length);
    expect(Object.values(s.byKind).reduce((a, b) => a + b, 0)).toBe(s.steps);
    expect(s.totalMs).toBe(run.steps.reduce((a, x) => a + x.durationMs, 0));
    const offsets = stepOffsets(run);
    expect(offsets[0]).toBe(0);
    expect(offsets[1]).toBe(run.steps[0]!.durationMs);
  });

  it('refuses malformed runs', () => {
    const base = agentRunSchema.parse(sample);
    const bad = [
      { ...base, steps: [] },
      { ...base, steps: [{ kind: 'plan', title: 'x', durationMs: 1 }] }, // no answer at the end
      { ...base, steps: [{ kind: 'tool', title: 'x', durationMs: 1 }, base.steps.at(-1)] }, // tool without name
      { ...base, steps: [{ kind: 'think', title: 'x', durationMs: 1 }] },
      { ...base, extra: true },
    ];
    for (const b of bad) expect(agentRunSchema.safeParse(b).success).toBe(false);
  });

  it('formats durations', () => {
    expect(formatMs(420)).toBe('420 ms');
    expect(formatMs(1370)).toBe('1.37 s');
    expect(formatMs(12_340)).toBe('12.3 s');
  });
});
