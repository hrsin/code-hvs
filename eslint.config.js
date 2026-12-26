// @ts-check
import js from '@eslint/js';
import astro from 'eslint-plugin-astro';
import globals from 'globals';
import { defineConfig } from 'eslint/config';
import tseslint from 'typescript-eslint';

/**
 * Architecture guard (CLAUDE.md §3): src/core must stay framework-agnostic so the
 * engine ports unchanged to React, Svelte or plain Vite. Any framework or UI-layer
 * import inside core fails lint (and therefore `npm run verify`).
 */
const CORE_FORBIDDEN = {
  paths: [
    { name: 'astro', message: 'src/core must be framework-agnostic (CLAUDE.md §3).' },
    { name: 'react', message: 'src/core must be framework-agnostic (CLAUDE.md §3).' },
    { name: 'react-dom', message: 'src/core must be framework-agnostic (CLAUDE.md §3).' },
    { name: 'vue', message: 'src/core must be framework-agnostic (CLAUDE.md §3).' },
    { name: 'svelte', message: 'src/core must be framework-agnostic (CLAUDE.md §3).' },
  ],
  patterns: [
    {
      group: ['astro/*', 'astro:*', 'react/*', 'react-dom/*', 'vue/*', 'svelte/*', '@astrojs/*'],
      message: 'src/core must be framework-agnostic (CLAUDE.md §3).',
    },
    {
      // `src/core/ui` (toast/tooltip/modal queues) is framework-free core, imported via the alias.
      group: ['@ui/*', '**/ui/*', '**/ui/**', '!@core/ui/*'],
      message: 'src/core must never import from src/ui (CLAUDE.md §3 layering).',
    },
  ],
};

export default defineConfig(
  {
    ignores: [
      'dist/',
      '**/dist/',
      '.astro/',
      '.vercel/',
      'node_modules/',
      'playwright-report/',
      'test-results/',
      'coverage/',
      '.lighthouseci/',
      '.claude/worktrees/',
      '.worktrees/',
      'docs/superpowers/specs/', // mockups, kept as they were shown
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  ...astro.configs.recommended,
  {
    languageOptions: { globals: { ...globals.browser, ...globals.node } },
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
    },
  },
  {
    // Tool configs that their loaders `require()` (Lighthouse CI): CommonJS on purpose.
    files: ['**/*.cjs'],
    languageOptions: { sourceType: 'commonjs' },
    rules: { '@typescript-eslint/no-require-imports': 'off' },
  },
  {
    // Promises (phase 10 T7): an un-awaited, un-caught promise hides its rejection; a promise
    // where a void callback is expected swallows it. Type-aware, so only for TypeScript files
    // (`.astro` frontmatter/scripts are thin and call into these modules). Fire-and-forget is
    // allowed when written as `void promise`, which says it on purpose.
    files: ['src/**/*.{ts,tsx}', 'scripts/**/*.ts'],
    languageOptions: { parserOptions: { projectService: true } },
    rules: {
      '@typescript-eslint/no-floating-promises': 'error',
      '@typescript-eslint/no-misused-promises': [
        'error',
        { checksVoidReturn: { arguments: false } },
      ],
    },
  },
  {
    // Site code reports through the UI (toasts, states) or console.warn/error; scripts are CLIs.
    files: ['src/**/*.{ts,tsx,astro}'],
    rules: { 'no-console': ['error', { allow: ['warn', 'error'] }] },
  },
  {
    // Secrets are read in one place (ADR-072). (src/core may not import astro:* at all, below.)
    files: ['src/**/*.{ts,tsx,astro}'],
    ignores: ['src/core/**', 'src/ui/lib/private.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        { name: 'astro:env/server', message: 'Read secrets through src/ui/lib/private.ts.' },
      ],
    },
  },
  {
    files: ['src/core/**/*.{ts,js,mts}'],
    ignores: ['src/core/zod.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          ...CORE_FORBIDDEN,
          paths: [
            ...CORE_FORBIDDEN.paths,
            // Zod's JIT probe trips the CSP (ADR-054); src/core/zod.ts turns it off.
            { name: 'zod', message: "Import { z } from src/core/zod.ts, not 'zod'." },
          ],
        },
      ],
    },
  },
  {
    files: ['src/core/zod.ts'],
    rules: { 'no-restricted-imports': ['error', CORE_FORBIDDEN] },
  },
);
