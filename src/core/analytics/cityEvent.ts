/**
 * One full load of the 3D city as the browser reports it (ADR-120). Either how long each stage
 * took, or that the visitor left before the city appeared; never both. The stages, on the page's
 * clock, each from the end of the one before:
 *
 * | Stage     | From                                  | To                                              |
 * | --------- | ------------------------------------- | ----------------------------------------------- |
 * | `paint`   | the visit to the address began        | the browser's first contentful paint            |
 * | `app`     | first contentful paint                | the page's app asks for the 3D engine           |
 * | `engine`  | the engine is asked for               | its code has arrived; plus starting the renderer |
 * | `files`   | the engine begins                     | the camera's paths; plus, once the renderer has started, surfaces, models, screens and lettering |
 * | `build`   | the files have arrived                | towers, signs, streets, landmarks, vehicles stand |
 * | `sky`     | those stand                           | sky, sun shadow and lighting passes are ready   |
 * | `shaders` | the lighting is ready                 | every shader is built and tried in hidden frames |
 * | `draw`    | the shaders are ready                 | the graphics card has finished the first picture |
 *
 * `total` runs from the beginning of the visit to the end of `draw`. The stages of one load do
 * not overlap. `files` and `engine` each have two parts, because the renderer starts between two
 * downloads. A worker shapes the skyline during `files` (ADR-122); only a wait for it, if it is late,
 * counts, as part of `build`. Medians over many loads still do not add up to the median total.
 */
import { z } from '@core/zod';

export const STAGES = [
  'paint',
  'app',
  'engine',
  'files',
  'build',
  'sky',
  'shaders',
  'draw',
] as const;
export type Stage = (typeof STAGES)[number];

export const MAX_LOAD_MS = 10 * 60_000;
export const MAX_FPS = 240;

/** `paint` and `app` are left out where the browser does not report its first paint. */
export type StageTimes = Record<Exclude<Stage, 'paint' | 'app'>, number> & {
  paint?: number | undefined;
  app?: number | undefined;
};
export type CityReading =
  { left: true } | { total: number; stages: StageTimes; fps?: number | undefined };

const ms = z.number().int().min(0).max(MAX_LOAD_MS);

export const cityEvent = z
  .strictObject({
    t: z.literal('city'),
    view: z.string().min(1).max(64),
    left: z.literal(true).optional(),
    total: ms.min(1).optional(),
    /** Frames a second over a short steady window; absent if the visitor left before it ended. */
    fps: z.number().int().min(1).max(MAX_FPS).optional(),
    stages: z
      .strictObject({
        paint: ms.optional(),
        app: ms.optional(),
        engine: ms,
        files: ms,
        build: ms,
        sky: ms,
        shaders: ms,
        draw: ms,
      })
      .optional(),
  })
  .refine((e) =>
    e.left
      ? e.total === undefined && e.fps === undefined && e.stages === undefined
      : e.total !== undefined &&
        e.stages !== undefined &&
        // Stages follow one another, so none is longer than the whole (rounding aside).
        Object.values(e.stages).every((v) => v === undefined || v <= e.total! + STAGES.length),
  );

const whole = (v: number) => Math.min(MAX_LOAD_MS, Math.max(0, Math.round(v)));

/** A reading as the event's fields: whole numbers within the bounds above. */
export function cityFields(r: CityReading): Omit<z.infer<typeof cityEvent>, 't' | 'view'> {
  if ('left' in r) return { left: true };
  const { paint, app, ...rest } = r.stages;
  return {
    total: Math.max(1, whole(r.total)),
    stages: {
      ...(paint === undefined ? {} : { paint: whole(paint) }),
      ...(app === undefined ? {} : { app: whole(app) }),
      engine: whole(rest.engine),
      files: whole(rest.files),
      build: whole(rest.build),
      sky: whole(rest.sky),
      shaders: whole(rest.shaders),
      draw: whole(rest.draw),
    },
    ...(r.fps === undefined || !Number.isFinite(r.fps)
      ? {}
      : { fps: Math.min(MAX_FPS, Math.max(1, Math.round(r.fps))) }),
  };
}
