import { useEffect, useState } from 'react';
import { buildActivity, type Activity } from '@core/city/about/pulse/activity';
import { rows, staticActivity } from '@core/city/about/pulse/content';
import { parseHoursPayload } from '@core/hours/payload';

/**
 * The chart's data (ADR-077): the build-time data at once, then the recorded hours merged in when
 * /api/activity answers with something valid. Any failure keeps the build-time data.
 */
export function useActivity(): Activity {
  const [activity, setActivity] = useState<Activity>(staticActivity);
  useEffect(() => {
    let gone = false;
    fetch('/api/activity', { headers: { Accept: 'application/json' } })
      .then((res) => (res.ok ? res.json() : null))
      .then((json: unknown) => {
        const payload = parseHoursPayload(json);
        if (!gone && payload && payload.days.length > 0) setActivity(buildActivity(rows, payload));
      })
      .catch(() => undefined);
    return () => {
      gone = true;
    };
  }, []);
  return activity;
}
