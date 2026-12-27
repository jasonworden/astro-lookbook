import starlight from '@astrojs/starlight';
import { defineConfig } from 'astro/config';
import starlightLookbook from 'astro-lookbook/starlight';

export default defineConfig({
  integrations: [
    starlight({
      title: 'Fish bar docs',
      customCss: ['./src/styles/site.css'],
      pagefind: false,
      plugins: [starlightLookbook()],
    }),
  ],
});
