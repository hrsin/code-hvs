/// <reference types="vitest/config" />
// getViteConfig reuses Astro's Vite setup, so tsconfig path aliases (@core/*, …) resolve in tests.
import { getViteConfig } from 'astro/config';

export default getViteConfig({
  test: {
    // src/core is DOM-oriented (behaviors, scene mounting), so tests run against jsdom.
    environment: 'jsdom',
    include: ['tests/unit/**/*.test.ts', 'src/**/*.test.ts'],
  },
});
