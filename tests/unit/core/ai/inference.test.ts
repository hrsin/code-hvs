import { describe, expect, it } from 'vitest';
import {
  load,
  mockLapTime,
  MOCK_LAP_TIME_URL,
  validateLapInput,
  type LapInput,
} from '@core/ai/inference';

const input: LapInput = { trackLengthM: 1100, corners: 18, stateOfChargePct: 80, tyre: 'medium' };

describe('inference contract', () => {
  it('loads only the mock model, which predicts and can be disposed', async () => {
    const model = await load(MOCK_LAP_TIME_URL);
    expect(model.mock).toBe(true);
    const p = await model.predict(input);
    expect(p.mock).toBe(true);
    expect(p.lapTimeS).toBeGreaterThan(0);
    model.dispose();
    await expect(model.predict(input)).rejects.toThrow(/disposed/);
    await expect(load('/models/lap.onnx')).rejects.toThrow(/No inference runtime/);
  });

  it('the mock formula moves the way a real one would', () => {
    const t = (o: Partial<typeof input>) => mockLapTime({ ...input, ...o }).lapTimeS;
    expect(t({ trackLengthM: 1500 })).toBeGreaterThan(t({}));
    expect(t({ corners: 30 })).toBeGreaterThan(t({}));
    expect(t({ tyre: 'wet' })).toBeGreaterThan(t({}));
    expect(t({ tyre: 'soft' })).toBeLessThan(t({}));
    expect(t({ stateOfChargePct: 10 })).toBeGreaterThan(t({ stateOfChargePct: 50 }));
    expect(t({ stateOfChargePct: 50 })).toBe(t({ stateOfChargePct: 90 }));
  });

  it('validates form input, naming the first bad field', () => {
    expect(validateLapInput({ ...input, trackLengthM: '1100' })).toMatchObject({ ok: true });
    expect(validateLapInput({ ...input, trackLengthM: '50' })).toMatchObject({
      ok: false,
      field: 'trackLengthM',
    });
    expect(validateLapInput({ ...input, corners: 'many' })).toMatchObject({ field: 'corners' });
    expect(validateLapInput({ ...input, stateOfChargePct: 101 })).toMatchObject({
      field: 'stateOfChargePct',
    });
    expect(validateLapInput({ ...input, tyre: 'slick' })).toMatchObject({ field: 'tyre' });
  });
});
