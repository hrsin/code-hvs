/// <reference types="vitest/config" />
// getViteConfig reuses Astro's Vite setup, so tsconfig path aliases (@core/*, …) resolve in tests.
import { getViteConfig } from 'astro/config';

export default getViteConfig({
  test: {
    // Most tests need no page, and making one for every file took more time than all the tests together. A file that
    // does need one begins with `// @vitest-environment jsdom`.
    environment: 'node',
    include: ['tests/unit/**/*.test.ts', 'src/**/*.test.ts'],
  },
});
