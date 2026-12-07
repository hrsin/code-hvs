/**
 * Agent run traces for the /lab/agents timeline (Brief §13, ADR-040), framework-free. A run is
 * an ordered list of steps (plan → tool call → observation → … → answer). Today the data is a
 * mock JSON file; a recorded real run (docs/FUTURE_AI.md) uses the same shape.
 */
import { z } from '../zod';

export const STEP_KINDS = ['plan', 'tool', 'observation', 'answer'] as const;
export type StepKind = (typeof STEP_KINDS)[number];

export const STEP_LABELS: Readonly<Record<StepKind, string>> = {
  plan: 'Plan',
  tool: 'Tool call',
  observation: 'Observation',
  answer: 'Answer',
};

const stepSchema = z
  .object({
    kind: z.enum(STEP_KINDS),
    title: z.string().min(1),
    detail: z.string().optional(),
    tool: z.string().optional(),
    input: z.string().optional(),
    output: z.string().optional(),
    durationMs: z.number().int().nonnegative(),
  })
  .strict()
  .refine((s) => s.kind !== 'tool' || Boolean(s.tool), 'a tool step names its tool');

export const agentRunSchema = z
  .object({
    /** True for made-up data; the page labels it as such. */
    mock: z.boolean(),
    id: z.string().min(1),
    title: z.string().min(1),
    agent: z.string().min(1),
    task: z.string().min(1),
    steps: z.array(stepSchema).min(1),
  })
  .strict()
  .refine((r) => r.steps.at(-1)?.kind === 'answer', 'a run ends with an answer');

export type AgentStep = z.infer<typeof stepSchema>;
export type AgentRun = z.infer<typeof agentRunSchema>;

export interface RunSummary {
  steps: number;
  totalMs: number;
  byKind: Record<StepKind, number>;
}

export function summarizeRun(run: AgentRun): RunSummary {
  const byKind = Object.fromEntries(STEP_KINDS.map((k) => [k, 0])) as Record<StepKind, number>;
  let totalMs = 0;
  for (const s of run.steps) {
    byKind[s.kind] += 1;
    totalMs += s.durationMs;
  }
  return { steps: run.steps.length, totalMs, byKind };
}

/** Start offset (ms) of each step from the start of the run. */
export function stepOffsets(run: AgentRun): number[] {
  let t = 0;
  return run.steps.map((s) => {
    const start = t;
    t += s.durationMs;
    return start;
  });
}

export const formatMs = (ms: number): string =>
  ms < 1000 ? `${ms} ms` : `${(ms / 1000).toFixed(ms < 10_000 ? 2 : 1)} s`;
