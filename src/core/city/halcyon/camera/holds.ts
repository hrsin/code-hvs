/** How long the page is and where its stops lie, in screens of scroll. Free of three.js, so that a page can lay itself out before the city has been downloaded. */
/** Screens of page scroll given to each stop and to each flight after it. */
export const HOLD = [1.0, 1.3, 1.5, 1.3, 1.7] as const;
export const FLIGHT = [1.8, 2.2, 2.4, 2.6] as const;
export const starts: number[] = [];
{
  let a = 0;
  HOLD.forEach((h, i) => {
    starts.push(a);
    a += h;
    if (i < FLIGHT.length) {
      starts.push(a);
      a += FLIGHT[i]!;
    }
  });
}
export const TOTAL = HOLD.reduce((a, b) => a + b, 0) + FLIGHT.reduce((a, b) => a + b, 0);
/** Seconds of an incoming flight that are played after a cut: enough to glide in and land. */
export const LANDING = 3.6;
/** Where section `i` begins and ends, in screens. */
export const holdRange = (i: number): [number, number] => [
  starts[i * 2]!,
  starts[i * 2]! + HOLD[i]!,
];
export const holdRest = (i: number): number => starts[i * 2]! + (i === 0 ? 0 : HOLD[i]! * 0.4);
