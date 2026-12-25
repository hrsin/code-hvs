import { useEffect, useState } from 'react';
import type { EngineHandle } from '@core/city/engine/Engine';
import { SkySwitch } from './SkySwitch';
import { currentMood, saveMood, setMood } from './theme';

/**
 * The time of day, in the header: day, dusk or night. The city and the overlay change over when the switch is halfway
 * there; the choice is remembered once it rests.
 */
export function DaySwitch({ engine }: { engine: EngineHandle | null }) {
  const [initial] = useState(currentMood);

  // the switch may have been turned while the city was being built: no sunrise or sunset for that
  useEffect(() => {
    engine?.setMood(currentMood(), true);
  }, [engine]);

  return (
    <SkySwitch
      defaultMood={initial}
      label="Time of day"
      onTurn={(m) => {
        engine?.setMood(m);
        setMood(m);
      }}
      onChange={saveMood}
    />
  );
}
