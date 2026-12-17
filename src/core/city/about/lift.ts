/**
 * Where the lift is, in floors from the top, for what is being read. `tops` are the heights of the roles on the
 * window; `line` is where one reads. It leaves for the next floor while that role comes up to the line.
 */
export function floorAt(tops: number[], line: number, ride = 240): number {
  return tops
    .slice(1)
    .reduce((p, top) => p + Math.min(1, Math.max(0, (line + ride / 2 - top) / ride)), 0);
}
