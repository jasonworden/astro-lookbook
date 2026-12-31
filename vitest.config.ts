import { fileURLToPath } from 'node:url';
import vue from '@vitejs/plugin-vue';
import { getViteConfig } from 'astro/config';
import { defineConfig, mergeConfig } from 'vitest/config';

// These draw .astro components, so they need Astro's Vite plugins.
const COMPONENT_TESTS = 'packages/astro/src/components.test.ts';
// These draw .vue components: on a server, and in a browser.
const VUE_SERVER_TESTS = 'packages/vitepress/src/**/*.server.test.ts';
const VUE_BROWSER_TESTS = 'packages/vitepress/src/**/*.browser.test.ts';
const astroVite = getViteConfig(
  {},
  {
    // The project's `include` is read from here, so COMPONENT_TESTS is a path from the repository's root.
    root: fileURLToPath(new URL('.', import.meta.url)),
    configFile: false,
    // Spaces and comments stay in the HTML, because some tests are about them.
    compressHTML: false,
    // Without this, Astro 6 adds where each element is in its source file.
    devToolbar: { enabled: false },
    logLevel: 'error',
  },
);

export default defineConfig({
  test: {
    globalSetup: 'scripts/check-projects.ts',
    projects: [
      {
        test: {
          name: 'units',
          environment: 'happy-dom',
          // docs-site/test/built/ needs a build: `pnpm site:test` runs it.
          include: [
            '{core,scripts}/**/*.test.ts',
            'packages/*/src/**/*.test.ts',
            'docs-site/test/*.test.ts',
          ],
          // Through the link, core/'s tests would run again for each package.
          exclude: [
            COMPONENT_TESTS,
            VUE_SERVER_TESTS,
            VUE_BROWSER_TESTS,
            'packages/*/src/core/**',
            '**/node_modules/**',
          ],
        },
      },
      async (env) =>
        mergeConfig(await astroVite(env), {
          test: { name: 'components', environment: 'node', include: [COMPONENT_TESTS] },
        }),
      {
        plugins: [vue()],
        test: { name: 'vue-server', environment: 'node', include: [VUE_SERVER_TESTS] },
      },
      {
        plugins: [vue()],
        test: {
          name: 'vue-browser',
          environment: 'happy-dom',
          environmentOptions: {
            // It loads no stylesheet, and would say so for each `<link>`.
            happyDOM: { settings: { handleDisabledFileLoadingAsSuccess: true } },
          },
          include: [VUE_BROWSER_TESTS],
        },
      },
    ],
  },
});
