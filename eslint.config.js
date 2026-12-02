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
      group: ['@ui/*', '**/ui/*', '**/ui/**'],
      message: 'src/core must never import from src/ui (CLAUDE.md §3 layering).',
    },
  ],
};

export default defineConfig(
  {
    ignores: [
      'dist/',
      '.astro/',
      '.vercel/',
      'node_modules/',
      'playwright-report/',
      'test-results/',
      'coverage/',
      // Vendored third-party decoders (three's Draco/Basis builds), copied by scripts/copy-decoders.ts.
      'public/decoders/',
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
    files: ['src/core/**/*.{ts,js,mts}'],
    rules: { 'no-restricted-imports': ['error', CORE_FORBIDDEN] },
  },
);
