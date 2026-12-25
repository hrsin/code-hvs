/** The city's hidden sensors that a visitor has found, kept in their own browser and never sent anywhere. */
export const SENSORS_KEY = 'hvs:sensors';
const COUNT = 5;

/** Null where the browser refuses it: even naming it may throw. */
export const localStore = (): Storage | null => {
  try {
    return localStorage;
  } catch {
    return null;
  }
};

export function readSensors(storage: Pick<Storage, 'getItem'> | null): number[] {
  try {
    const kept = (storage?.getItem(SENSORS_KEY) ?? '').split(',').filter(Boolean).map(Number);
    return [...new Set(kept)].filter((n) => Number.isInteger(n) && n >= 0 && n < COUNT);
  } catch {
    return []; // storage blocked: they can be found again
  }
}

export function keepSensor(storage: Pick<Storage, 'getItem' | 'setItem'> | null, i: number): void {
  try {
    storage?.setItem(SENSORS_KEY, [...new Set([...readSensors(storage), i])].join(','));
  } catch {
    /* not remembered, still found */
  }
}

export const sensorNote = (n: number, all: number): string =>
  n < all ? `Sensor ${n} of ${all}` : `All ${all} sensors found. Look up.`;
