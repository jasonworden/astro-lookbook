# Moving from astro-lookbook

Part of the [astro-lookbooklet docs](../README.md#docs).

Until 0.4.0, this package was called `astro-lookbook`. The components, their props and slots,
the `--sg-*` tokens and the `sg-` classes have the same names as before. To move a site:

1. Swap the packages:

   ```bash
   npm uninstall astro-lookbook
   ```

   ```bash
   npm install astro-lookbooklet
   ```

2. Change the name in your imports. On a Starlight site that includes `astro-lookbook/starlight` in
   `astro.config.mjs` and `astro-lookbook/starlight/components` in the page.
