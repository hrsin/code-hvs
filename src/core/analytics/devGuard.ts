/**
 * Whether this run of the site may write analytics events (ADR-121). `astro dev` loads
 * `.env.local`, which holds the live `DATABASE_URL`, so without this a visit to the dev server is
 * counted as a real one. The dev server writes nothing unless `ANALYTICS_IN_DEV=1`; builds
 * (the live site, `npm run preview`, the e2e run) are unaffected. Reading is never blocked: the
 * lab still shows the live figures in dev.
 */
export function collectsEvents(run: { dev: boolean; optIn: string | undefined }): boolean {
  return !run.dev || run.optIn?.trim() === '1';
}
