/**
 * In-browser inference contract for /lab/ml (Brief §13, ADR-040), framework-free. `load(url)`
 * gives a model with `predict(input)` and `dispose()`. The future runtime is ONNX Runtime Web
 * (`onnxruntime-web`, WASM/WebGPU), deliberately **not installed** yet: today the only model is
 * `mock:lap-time`, a hand-written formula standing in for a trained lap-time predictor, and
 * every result says it is mock output.
 */

export interface InferenceModel<I, O> {
  readonly id: string;
  /** True when the output is not from a trained model. */
  readonly mock: boolean;
  predict(input: I): Promise<O>;
  dispose(): void;
}

export const MOCK_LAP_TIME_URL = 'mock:lap-time';

export type Tyre = 'soft' | 'medium' | 'wet';

export interface LapInput {
  /** Track length in metres. */
  trackLengthM: number;
  corners: number;
  /** Battery state of charge, 0–100 %. */
  stateOfChargePct: number;
  tyre: Tyre;
}

export interface LapPrediction {
  lapTimeS: number;
  /** Spread of the (mock) estimate, ± seconds. */
  rangeS: number;
  mock: true;
}

export const LAP_LIMITS = {
  trackLengthM: { min: 200, max: 5000 },
  corners: { min: 0, max: 60 },
  stateOfChargePct: { min: 5, max: 100 },
} as const;

export const TYRES: readonly Tyre[] = ['soft', 'medium', 'wet'];

/** The input, or a message naming the first field out of range. */
export function validateLapInput(
  input: Partial<Record<keyof LapInput, unknown>>,
): { ok: true; value: LapInput } | { ok: false; field: keyof LapInput; message: string } {
  const num = (v: unknown) => (typeof v === 'number' ? v : Number(v));
  const value = {
    trackLengthM: num(input.trackLengthM),
    corners: num(input.corners),
    stateOfChargePct: num(input.stateOfChargePct),
    tyre: input.tyre as Tyre,
  };
  for (const key of ['trackLengthM', 'corners', 'stateOfChargePct'] as const) {
    const { min, max } = LAP_LIMITS[key];
    const v = value[key];
    if (!Number.isFinite(v) || v < min || v > max) {
      return { ok: false, field: key, message: `Enter a number from ${min} to ${max}.` };
    }
  }
  if (!TYRES.includes(value.tyre)) {
    return { ok: false, field: 'tyre', message: 'Pick a tyre.' };
  }
  return { ok: true, value };
}

const TYRE_FACTOR: Readonly<Record<Tyre, number>> = { soft: 0.97, medium: 1, wet: 1.18 };

/**
 * The mock formula: a base speed, time lost per corner, a tyre factor and a penalty below 30 %
 * charge (derating). Plausible shapes, made-up numbers; not a model of any real car.
 */
export function mockLapTime(input: LapInput): LapPrediction {
  const baseSpeedMs = 16; // ~58 km/h average, an autocross-like pace
  const cornerLossS = 0.35;
  const derate = input.stateOfChargePct < 30 ? 1 + (30 - input.stateOfChargePct) * 0.004 : 1;
  const raw =
    (input.trackLengthM / baseSpeedMs + input.corners * cornerLossS) *
    TYRE_FACTOR[input.tyre] *
    derate;
  const lapTimeS = Math.round(raw * 100) / 100;
  return { lapTimeS, rangeS: Math.round(lapTimeS * 4) / 100, mock: true };
}

/** Loads a model. Only `mock:lap-time` exists until a runtime is added (ADR-040). */
export async function load(modelUrl: string): Promise<InferenceModel<LapInput, LapPrediction>> {
  if (modelUrl !== MOCK_LAP_TIME_URL) {
    throw new Error(`No inference runtime installed for ${modelUrl} (mock:lap-time only).`);
  }
  let disposed = false;
  return {
    id: MOCK_LAP_TIME_URL,
    mock: true,
    async predict(input) {
      if (disposed) throw new Error('Model disposed');
      return mockLapTime(input);
    },
    dispose() {
      disposed = true;
    },
  };
}
