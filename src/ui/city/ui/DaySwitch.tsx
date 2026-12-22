import { useEffect, useState } from 'react';
import type { EngineHandle } from '@core/city/engine/Engine';
import { SkySwitch } from './SkySwitch';
import { isDay, saveDay, setDay } from './theme';

/**
 * The time of day, in the header. The scene follows the switch as it turns (drag it halfway and the city stops at
 * sunrise); the overlay changes over at the middle; the choice is remembered once it rests.
 */
export function DaySwitch({ engine }: { engine: EngineHandle | null }) {
  const [initial] = useState(isDay);

  // the switch may have been turned while the city was being built: no sunrise or sunset for that
  useEffect(() => {
    engine?.setDay(isDay() ? 1 : 0, true);
  }, [engine]);

  return (
    <SkySwitch
      defaultDay={initial}
      label="Day mode"
      onProgress={(p) => {
        engine?.setDay(p);
        setDay(p >= 0.5);
      }}
      onChange={saveDay}
    />
  );
}
