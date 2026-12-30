declare module 'virtual:astro-lookbooklet/starlight-styles';

declare module 'virtual:astro-lookbooklet/starlight-tokens' {
  const css: string;
  export default css;
}

declare module 'virtual:astro-lookbooklet/starlight-code' {
  /** What Expressive Code adds to a page beside its blocks, or nothing on a site that turns it off. */
  export default function codeStyles(): Promise<{
    /** The styles for its themes. */
    themes: string;
    /** The stylesheet and script that all blocks share. */
    shared: {
      tagName: 'link' | 'style' | 'script';
      properties: Record<string, string>;
      children: { value: string }[];
    }[];
  }>;
}

declare module 'virtual:astro-lookbooklet/starlight-theme' {
  /** Picks the reader's theme before the first paint. */
  const ThemeProvider: typeof import('@astrojs/starlight/components/ThemeProvider.astro').default;
  export default ThemeProvider;
}
