/**
 * Flags adapter (ADR-038). `buildFlags` is the content file's flags plus `PUBLIC_FLAG_*` overrides, fixed at
 * build time; it is safe in browser scripts (no `astro:content`, no zod; they are validated
 * by the content loader at build). Pages rendered per request read `flagsFor(Astro.locals)`,
 * which adds the owner's `lab_flags` overrides once the middleware has verified the session.
 */
import {
  createFlagReader,
  envOverrides,
  resolveFlags,
  type FlagReader,
  type Flags,
} from '@core/flags';
import flagsJson from '@content/content.yaml?part=flags';

export const buildFlags: FlagReader = createFlagReader(
  resolveFlags({ defaults: flagsJson as Flags, env: envOverrides(import.meta.env) }),
);

export const isEnabled = buildFlags.isEnabled;

/** The flags for this request: lab overrides when the middleware set them, else build flags. */
export const flagsFor = (locals: { flags?: FlagReader | undefined }): FlagReader =>
  locals.flags ?? buildFlags;
