import css from '@eslint/css';
import js from '@eslint/js';
import eslintConfigPrettier from 'eslint-config-prettier';
import astro from 'eslint-plugin-astro';
import baselineJs from 'eslint-plugin-baseline-js';
import globals from 'globals';
import tseslint from 'typescript-eslint';

const JS_FILES = ['**/*.{js,mjs,ts,astro}'];

// The JavaScript configs below don't all set `files`, so they would also run on CSS, which their
// rules can't parse. Keep them on JavaScript, TypeScript and Astro files.
const forJs = (configs) =>
  configs.map((config) => (config.files ? config : { ...config, files: JS_FILES }));

// The browser support target. "Browser support" in packages/astro/README.md names it too.
const BASELINE = 2026;

export default [
  {
    ignores: [
      '**/node_modules/**',
      '**/.astro/**',
      '**/dist/**',
      '.worktrees/**',
      // Links to core/, which is linted where it is. A failed pack leaves a copy.
      'packages/*/src/core/**',
    ],
  },
  ...forJs([js.configs.recommended, ...tseslint.configs.recommended, ...astro.configs.recommended]),
  {
    files: JS_FILES,
    languageOptions: { globals: { ...globals.browser, ...globals.node } },
  },
  // JavaScript features outside the Baseline target, in the code that runs in browsers.
  {
    files: ['core/**/*.ts', 'packages/*/src/**/*.{ts,astro}'],
    ignores: ['**/*.test.ts'],
    plugins: { 'baseline-js': baselineJs },
    rules: {
      // The same options as the plugin's `recommended` preset, which only covers .js files.
      'baseline-js/use-baseline': [
        'error',
        {
          available: BASELINE,
          includeWebApis: { preset: 'auto' },
          includeJsBuiltins: { preset: 'auto' },
        },
      ],
    },
  },
  // CSS features outside the Baseline target.
  {
    files: ['**/*.css'],
    language: 'css/css',
    plugins: { css },
    rules: { 'css/use-baseline': ['error', { available: BASELINE }] },
  },
  eslintConfigPrettier,
];
