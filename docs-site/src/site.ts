/** The one place that holds the site's address. A move to another domain changes this line. */
export const SITE = 'https://lookbooklet.jasonworden.com';

export const REPO = 'https://github.com/jasonworden/lookbooklet';

export const SITE_NAME = 'lookbooklet';

export const DESCRIPTION =
  "A style guide page for your Astro or VitePress site, with your site's own colors, type and buttons.";

export const ISSUES = `${REPO}/issues`;

export const NPM = 'https://www.npmjs.com/package/lookbooklet';

/** For each link to another site. theme.css tells a screen reader that it opens in a new tab. */
export const NEW_TAB = { target: '_blank', rel: 'noopener' } as const;
