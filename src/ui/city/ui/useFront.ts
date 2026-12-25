import { useCallback, useSyncExternalStore } from 'react';
import { projectIndex } from '@core/city/showcase/content';
import { useEngine } from './scene';

const never = () => () => {};

/** Which project stands in front in the city, as its place in the list. The first one until there is a city. */
export function useFront(): number {
  const projects = useEngine()?.projects;
  const listen = useCallback(
    (tell: () => void) => (projects ? projects.listen(tell) : never()),
    [projects],
  );
  return useSyncExternalStore(listen, () =>
    projects ? Math.max(0, projectIndex(projects.front())) : 0,
  );
}
