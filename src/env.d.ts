// Request-scoped values set by src/middleware.ts.
declare namespace App {
  interface Locals {
    /** The verified lab session on `/lab/**` requests (null when absent or invalid). */
    labSession?: import('@core/lab/auth').SessionClaims | null;
  }
}
