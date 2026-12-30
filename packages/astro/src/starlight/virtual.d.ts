declare module 'virtual:astro-lookbooklet/starlight-styles';

declare module 'virtual:astro-lookbooklet/starlight-tokens' {
  const css: string;
  export default css;
}

declare module 'virtual:astro-lookbooklet/starlight-code' {
  /** Expressive Code's styles for its themes, or nothing on a site that turns it off. */
  export default function codeStyles(): Promise<string>;
}
