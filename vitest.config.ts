import { fileURLToPath } from 'node:url';
import { getViteConfig } from 'astro/config';
import { defineConfig, mergeConfig } from 'vitest/config';

// These draw .astro components, so they need Astro's Vite plugins.
const COMPONENT_TESTS = 'src/components.test.ts';
const astroVite = getViteConfig(
  {},
  {
    root: fileURLToPath(new URL('.', import.meta.url)),
    configFile: false,
    // Spaces and comments stay in the HTML, because some tests are about them.
    compressHTML: false,
    logLevel: 'error',
  },
);

export default defineConfig({
  test: {
    projects: [
      {
        test: {
          name: 'units',
          environment: 'happy-dom',
          include: ['src/**/*.test.ts'],
          exclude: [COMPONENT_TESTS],
        },
      },
      async (env) =>
        mergeConfig(await astroVite(env), {
          test: { name: 'components', environment: 'node', include: [COMPONENT_TESTS] },
        }),
    ],
  },
});
