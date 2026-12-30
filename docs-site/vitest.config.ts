import { defineConfig } from 'vitest/config';

// Tests of the built site, in dist/, so they run after a build. The unit tests beside them run with
// the rest of the repository's, from the root's config.
export default defineConfig({
  test: {
    include: ['test/built/*.test.ts'],
    environmentOptions: {
      // It loads no stylesheet, and would say so for each `<link>`.
      happyDOM: { settings: { handleDisabledFileLoadingAsSuccess: true } },
    },
  },
});
