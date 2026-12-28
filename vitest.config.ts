import { fileURLToPath } from 'node:url';
import { getViteConfig } from 'astro/config';
import { defineConfig, mergeConfig } from 'vitest/config';

// These draw .astro components, so they need Astro's Vite plugins.
const COMPONENT_TESTS = 'packages/astro/src/components.test.ts';
const astroVite = getViteConfig(
  {},
  {
    // The project's `include` is read from here, so COMPONENT_TESTS is a path from the repository's root.
    root: fileURLToPath(new URL('.', import.meta.url)),
    configFile: false,
    // Spaces and comments stay in the HTML, because some tests are about them.
    compressHTML: false,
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
          include: ['{core,scripts}/**/*.test.ts', 'packages/*/src/**/*.test.ts'],
          // Through the link, core/'s tests would run again for each package.
          exclude: [COMPONENT_TESTS, 'packages/*/src/core/**', '**/node_modules/**'],
        },
      },
      async (env) =>
        mergeConfig(await astroVite(env), {
          test: { name: 'components', environment: 'node', include: [COMPONENT_TESTS] },
        }),
    ],
  },
});
