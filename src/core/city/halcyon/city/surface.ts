/** What a wall is made of. Colours are linear albedo, sizes are metres. One table drives every solid thing in the city. */
export interface Surface {
  a: [number, number, number];
  b: [number, number, number]; // main tone, and the tone it stains or weathers to
  layer: number;
  size: number; // which scan, and how many metres one tile covers
  rough: number;
  metal: number;
  tone: number;
  bump: number;
  joint: [number, number]; // block or panel size, 0 for none
  streak: number;
  wear: number; // rain streaks below ledges, rubbed edges
  clean: number; // 0 takes all the weather the walls get, 1 is washed every week
  tilt: number; // how far each panel hangs out of true, in radians: neighbours then mirror different bits of sky
  grain: number; // how far its brushing smears what it mirrors, in radians
  glass: boolean; // the windows in such a wall wear the same coating, so wall and window read as one sheet
}

export const L = {
  plaster: 0,
  concrete: 1,
  brushed: 2,
  brick: 3,
  asphalt: 4,
  rust: 5,
  bitumen: 6,
  paint: 7,
  stone: 8,
  tile: 9,
  wood: 10,
  ribbed: 11,
};

export const s = (
  a: [number, number, number],
  b: [number, number, number],
  layer: number,
  size: number,
  rough: number,
  metal: number,
  tone: number,
  bump: number,
  joint: [number, number],
  streak: number,
  wear: number,
): Surface => ({
  a,
  b,
  layer,
  size,
  rough,
  metal,
  tone,
  bump,
  joint,
  streak,
  wear,
  clean: 0,
  tilt: 0,
  grain: 0,
  glass: false,
});
