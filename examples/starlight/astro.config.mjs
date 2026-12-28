import starlight from '@astrojs/starlight';
import { defineConfig } from 'astro/config';
import starlightLookbooklet from 'astro-lookbooklet/starlight';

export default defineConfig({
  integrations: [
    starlight({
      title: 'Nocturne manual',
      customCss: ['./src/styles/site.css'],
      pagefind: false,
      sidebar: [
        { label: 'Welcome', link: '/' },
        { label: 'Applying it', link: '/applying/' },
        { label: 'SOS', link: '/sos/' },
        { label: 'Style guide', link: '/style-guide/' },
      ],
      plugins: [starlightLookbooklet()],
    }),
  ],
});
