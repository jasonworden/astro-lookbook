/** @type {import("prettier").Config} */
export default {
  plugins: ['prettier-plugin-astro'],
  printWidth: 100,
  singleQuote: true,
  overrides: [
    {
      // The templates are the READMEs' samples, which Prettier formats as part of a Markdown file.
      files: ['**/*.md', 'packages/lookbooklet/templates/**'],
      options: { singleQuote: false },
    },
  ],
};
