// Request-scoped values set by src/middleware.ts.
declare namespace App {
  interface Locals {
    /** The verified lab session on `/lab/**` requests (null when absent or invalid). */
    labSession?: import('@core/lab/auth').SessionClaims | null;
    /** Flags with the owner's `lab_flags` overrides; set only with a verified lab session. */
    flags?: import('@core/flags').FlagReader;
  }
}

/** One part of the content file, not yet validated (scripts/content.ts). */
declare module '@content/content.yaml?part=*' {
  const part: unknown;
  export default part;
}
