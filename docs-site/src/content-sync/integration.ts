import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { AstroIntegration } from 'astro';
import { PAGES } from './manifest';
import { syncContent, type SyncOptions } from './sync';

/** Makes the docs pages from the packages' Markdown, and again when a file changes in `astro dev`. */
export function contentSync(): AstroIntegration {
  let options: SyncOptions;
  return {
    name: 'lookbooklet-content-sync',
    hooks: {
      'astro:config:setup': ({ config }) => {
        options = {
          repoRoot: fileURLToPath(new URL('..', config.root)),
          outDir: fileURLToPath(new URL('content/docs', config.srcDir)),
        };
        syncContent(options);
      },
      'astro:server:setup': ({ server, logger }) => {
        const sources = PAGES.map(({ source }) => join(options.repoRoot, source));
        server.watcher.add(sources);
        server.watcher.on('all', (_event, path) => {
          if (!sources.includes(path)) return;
          try {
            syncContent(options);
          } catch (error) {
            // A link that's half typed shouldn't stop the server.
            logger.error(error instanceof Error ? error.message : String(error));
          }
        });
      },
    },
  };
}
