/** True in `astro dev` and Vitest; false in production builds (Vite replaces it statically). */
export const isDev: boolean = Boolean(import.meta.env?.DEV);

/** console.warn in development only, so production consoles stay clean. */
export function devWarn(...args: unknown[]): void {
  if (isDev) console.warn('[code-hvs]', ...args);
}
