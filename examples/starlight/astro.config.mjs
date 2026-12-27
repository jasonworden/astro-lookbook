import starlight from '@astrojs/starlight';
import { defineConfig } from 'astro/config';
import starlightLookbook from 'astro-lookbook/starlight';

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
      plugins: [starlightLookbook()],
    }),
  ],
});
