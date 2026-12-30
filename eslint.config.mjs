import css from '@eslint/css';
import js from '@eslint/js';
import eslintConfigPrettier from 'eslint-config-prettier';
import astro from 'eslint-plugin-astro';
import baselineJs from 'eslint-plugin-baseline-js';
import vue from 'eslint-plugin-vue';
import globals from 'globals';
import tseslint from 'typescript-eslint';

const JS_FILES = ['**/*.{js,mjs,ts,astro,vue}'];

// The JavaScript configs below don't all set `files`, so they would also run on CSS, which their
// rules can't parse. Keep them on JavaScript, TypeScript, Astro and Vue files.
const forJs = (configs) =>
  configs.map((config) => (config.files ? config : { ...config, files: JS_FILES }));

// The browser support target. "Browser support" in each package's docs/limits.md names it too.
const BASELINE = 2026;
// The docs site's own target. Its readers aren't only people who can use the kit.
const SITE_BASELINE = 'widely';

// The same options as the plugin's `recommended` preset, which only covers .js files.
const baselineJsRule = (available) => [
  'error',
  { available, includeWebApis: { preset: 'auto' }, includeJsBuiltins: { preset: 'auto' } },
];

export default [
  {
    ignores: [
      '**/node_modules/**',
      '**/.astro/**',
      '**/dist/**',
      '**/.vitepress/cache/**',
      '.worktrees/**',
      // Links to core/, which is linted where it is. A failed pack leaves a copy.
      'packages/*/src/core/**',
    ],
  },
  ...forJs([
    js.configs.recommended,
    ...tseslint.configs.recommended,
    ...astro.configs.recommended,
    ...vue.configs['flat/recommended'],
  ]),
  {
    files: JS_FILES,
    languageOptions: { globals: { ...globals.browser, ...globals.node } },
  },
  {
    files: ['**/*.vue'],
    // For `<script lang="ts">`.
    languageOptions: { parserOptions: { parser: tseslint.parser } },
    rules: {
      // Many of the kit's components have a one-word name, such as Story.
      'vue/multi-word-component-names': 'off',
      // A prop that TypeScript marks as optional has a default of `undefined`.
      'vue/require-default-prop': 'off',
      // `innerHTML` is the name of a property, and Vue takes no other.
      'vue/attribute-hyphenation': ['warn', 'always', { ignore: ['innerHTML'] }],
    },
  },
  // JavaScript features outside the Baseline target, in the code that runs in browsers.
  {
    files: ['core/**/*.ts', 'packages/*/src/**/*.{ts,astro,vue}'],
    ignores: ['**/*.test.ts'],
    plugins: { 'baseline-js': baselineJs },
    rules: { 'baseline-js/use-baseline': baselineJsRule(BASELINE) },
  },
  // The same for the docs site: the code in its pages' `<script>`s, and what they import. The rest of
  // its code runs in Node, when it's built.
  {
    files: ['docs-site/src/**/*.astro/*.{js,ts}', 'docs-site/src/scripts/**/*.ts'],
    plugins: { 'baseline-js': baselineJs },
    rules: { 'baseline-js/use-baseline': baselineJsRule(SITE_BASELINE) },
  },
  // CSS features outside the Baseline target.
  {
    files: ['**/*.css'],
    language: 'css/css',
    plugins: { css },
    rules: { 'css/use-baseline': ['error', { available: BASELINE }] },
  },
  // It reads no `<style>` block. docs-site/test/styles.test.ts keeps them out of the site.
  {
    files: ['docs-site/**/*.css'],
    rules: { 'css/use-baseline': ['error', { available: SITE_BASELINE }] },
  },
  eslintConfigPrettier,
];
