import * as TSL from 'three/tsl';
/**
 * The shading language, untyped. The published types cannot follow our mixed node expressions, and
 * annotating each one hides the maths. Mistakes surface at once as shader compile errors in the capture script.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type N = any;
export const T: Record<string, N> = TSL as unknown as Record<string, N>;
